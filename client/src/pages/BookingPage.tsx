import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { Button, ButtonLink } from '../components/ui/Button';
import {
  bookingTicketCountSchema,
  MAX_BOOKING_TICKETS,
  MIN_BOOKING_TICKETS,
  parseInitialBookingQuantity,
} from '../features/bookings/bookingValidation';
import { EventDetailsSkeleton, EventNotFoundState } from '../features/events/EventDetailsStates';
import { getEventBookingAvailability } from '../features/events/eventAvailability';
import { useCreateBooking } from '../hooks/useBookings';
import { useEventDetails } from '../hooks/usePublicEvents';
import { useAuthStore } from '../store/authStore';
import { getApiErrorMessage, isNotFoundOrInvalidIdError } from '../utils/apiError';
import { formatInrFromPaise, multiplyPaise } from '../utils/currency';
import { formatEventCardDateTime } from '../utils/date';
import { getEventCoverMedia } from '../utils/eventMedia';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tixora-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const { data: event, isLoading, isError, error, refetch } = useEventDetails(id);
  const createBookingMutation = useCreateBooking();

  const [quantityInput, setQuantityInput] = useState<string>(() =>
    String(parseInitialBookingQuantity(searchParams.get('quantity'))),
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());

  if (isLoading) {
    return <EventDetailsSkeleton />;
  }

  if (isError && isNotFoundOrInvalidIdError(error)) {
    return <EventNotFoundState />;
  }

  if (isError || !event) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer>
          <ErrorState
            title="Unable to load booking event details"
            description={getApiErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </PageContainer>
      </section>
    );
  }

  const availability = getEventBookingAvailability(event);
  const coverMedia = getEventCoverMedia(event.category);
  const parsedNumeric = Number(quantityInput);
  const previewQuantity =
    Number.isInteger(parsedNumeric) && parsedNumeric >= 1 && parsedNumeric <= MAX_BOOKING_TICKETS
      ? parsedNumeric
      : 0;
  const totalPaise = multiplyPaise(event.ticketPrice, previewQuantity);

  const updateQuantity = (nextRaw: string) => {
    setQuantityInput(nextRaw);
    setValidationError(null);
    createBookingMutation.reset();
    // Generate a fresh key whenever ticket quantity changes so retries don't hit 409 conflict.
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handleConfirmBooking = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setValidationError(null);

    const parsed = bookingTicketCountSchema.safeParse({ ticketCount: quantityInput });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid ticket quantity');
      return;
    }

    if (parsed.data.ticketCount > event.availableSeats) {
      setValidationError(`Only ${event.availableSeats} seats remaining for this event.`);
      return;
    }

    try {
      const confirmed = await createBookingMutation.mutateAsync({
        eventId: event.id,
        ticketCount: parsed.data.ticketCount,
        idempotencyKey,
      });

      void navigate(`/bookings/${confirmed.id}/confirmation`, { replace: true });
    } catch {
      // Handled via createBookingMutation.error
    }
  };

  return (
    <section className="py-gutter-xl md:py-12 bg-light-surface">
      <PageContainer className="max-w-6xl">
        {/* Step Indicator */}
        <div className="flex items-center justify-between max-w-md mb-gutter-xl">
          <div className="flex items-center gap-gutter-xs text-light-primary font-label text-label-md">
            <span className="w-6 h-6 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center tabular-nums">
              1
            </span>
            <span>Tickets</span>
          </div>
          <div className="flex-1 h-px bg-light-outline-variant mx-3" />
          <div className="flex items-center gap-gutter-xs text-light-on-surface font-label text-label-md">
            <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center tabular-nums">
              2
            </span>
            <span>Confirm</span>
          </div>
          <div className="flex-1 h-px bg-light-outline-variant mx-3" />
          <div className="flex items-center gap-gutter-xs text-light-on-surface-variant font-label text-label-md">
            <span className="w-6 h-6 rounded-full bg-light-surface-container-high text-light-on-surface-variant flex items-center justify-center tabular-nums">
              3
            </span>
            <span>Confirmed</span>
          </div>
        </div>

        {!availability.isBookable ? (
          <div className="max-w-xl rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Booking is closed
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {availability.unavailableReason}
            </p>
            <div className="flex flex-wrap gap-gutter-sm">
              <ButtonLink to={`/events/${event.id}`} variant="outline" size="md">
                Back to Event Details
              </ButtonLink>
              <ButtonLink to="/events" variant="primary" size="md">
                Explore Events
              </ButtonLink>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            {/* Left Column: Reservation & V1 Confirmation Notice */}
            <form
              id="booking-confirm-form"
              onSubmit={handleConfirmBooking}
              noValidate
              className="lg:col-span-7 flex flex-col gap-gutter-lg"
            >
              <section className="p-gutter-lg md:p-gutter-xl rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <h1 className="font-headline text-headline-md text-light-on-surface">
                    Review &amp; confirm booking
                  </h1>
                  <span className="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-md tabular-nums">
                    {event.availableSeats} seats left
                  </span>
                </div>

                {user && (
                  <div className="p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <div>
                      <p className="font-label text-label-sm text-light-on-surface-variant uppercase">
                        Account Holder
                      </p>
                      <p className="font-title text-title-md text-light-on-surface">{user.name}</p>
                    </div>
                    <div>
                      <p className="font-label text-label-sm text-light-on-surface-variant uppercase">
                        Email
                      </p>
                      <p className="font-body text-body-md text-light-on-surface">{user.email}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="booking-ticket-quantity"
                    className="font-label text-label-md text-light-on-surface"
                  >
                    Ticket quantity (1–{Math.min(MAX_BOOKING_TICKETS, event.availableSeats)})
                  </label>
                  <div className="flex items-center gap-gutter-sm">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={previewQuantity <= MIN_BOOKING_TICKETS}
                      onClick={() =>
                        updateQuantity(String(Math.max(1, (previewQuantity || 1) - 1)))
                      }
                      className="w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface flex items-center justify-center text-light-on-surface hover:bg-light-surface-container disabled:opacity-45 cursor-pointer"
                    >
                      −
                    </button>
                    <input
                      id="booking-ticket-quantity"
                      type="number"
                      min={MIN_BOOKING_TICKETS}
                      max={MAX_BOOKING_TICKETS}
                      value={quantityInput}
                      onChange={(e) => updateQuantity(e.target.value)}
                      className="w-24 text-center rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary"
                    />
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={
                        previewQuantity >= Math.min(MAX_BOOKING_TICKETS, event.availableSeats)
                      }
                      onClick={() =>
                        updateQuantity(
                          String(
                            Math.min(
                              Math.min(MAX_BOOKING_TICKETS, event.availableSeats),
                              (previewQuantity || 0) + 1,
                            ),
                          ),
                        )
                      }
                      className="w-10 h-10 rounded-full border border-light-outline-variant bg-light-surface flex items-center justify-center text-light-on-surface hover:bg-light-surface-container disabled:opacity-45 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  {validationError && (
                    <p className="font-body text-body-sm text-light-error">{validationError}</p>
                  )}
                </div>
              </section>

              <section className="p-gutter-lg md:p-gutter-xl rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <span
                    className="material-symbols-outlined text-light-primary text-[20px]"
                    aria-hidden="true"
                  >
                    verified_user
                  </span>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    Direct Reservation Confirmation
                  </h2>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Payments are not implemented in V1. Submitting this form reserves your seats and
                  generates a confirmed booking reference directly in the Tixora booking system.
                </p>
              </section>

              {Boolean(createBookingMutation.error) && (
                <div
                  role="alert"
                  className="px-gutter-md py-3 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md flex flex-col gap-gutter-xs"
                >
                  <span>
                    {getApiErrorMessage(createBookingMutation.error, 'Unable to complete booking.')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void refetch();
                    }}
                    className="self-start underline font-label text-label-sm cursor-pointer"
                  >
                    Refresh event availability
                  </button>
                </div>
              )}
            </form>

            {/* Right Column: Sticky Order Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-28">
              <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Booking summary
                </h2>

                <div className="flex items-center gap-gutter-md pb-gutter-md border-b border-light-outline-variant/40">
                  <img
                    src={coverMedia.url}
                    alt={coverMedia.alt}
                    className="w-20 h-20 rounded-md object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-label text-label-sm text-accent uppercase tabular-nums">
                      {formatEventCardDateTime(event.eventDateTime)}
                    </p>
                    <p className="font-title text-title-md text-light-on-surface truncate">
                      {event.name}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {event.venue}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-sm font-body text-body-md">
                  <div className="flex items-center justify-between text-light-on-surface">
                    <span>{previewQuantity} × Standard Admission</span>
                    <span className="tabular-nums">{formatInrFromPaise(event.ticketPrice)}</span>
                  </div>
                  <div className="flex items-center justify-between text-light-on-surface-variant">
                    <span>Confirmation mode</span>
                    <span className="text-success font-label text-label-md">System Reserved</span>
                  </div>
                </div>

                <div className="pt-gutter-md border-t border-light-outline-variant/50 flex items-center justify-between">
                  <span className="font-title text-title-lg text-light-on-surface">
                    Total booking value
                  </span>
                  <span
                    data-testid="booking-total-price"
                    className="font-headline text-headline-md text-light-primary tabular-nums"
                  >
                    {formatInrFromPaise(totalPaise, { freeLabel: false })}
                  </span>
                </div>

                <Button
                  type="submit"
                  form="booking-confirm-form"
                  variant="primary"
                  size="lg"
                  disabled={createBookingMutation.isPending}
                  className="w-full py-3.5"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    confirmation_number
                  </span>
                  <span>
                    {createBookingMutation.isPending
                      ? 'Confirming reservation...'
                      : 'Confirm Booking'}
                  </span>
                </Button>

                <Link
                  to={`/events/${event.id}`}
                  className="text-center font-label text-label-md text-light-primary hover:underline"
                >
                  ← Back to event details
                </Link>
              </div>
            </aside>
          </div>
        )}
      </PageContainer>
    </section>
  );
}
