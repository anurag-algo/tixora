import { useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { ButtonLink } from '../components/ui/Button';
import { BookingStepper } from '../features/bookings/BookingStepper';
import { BookingSummarySidebar } from '../features/bookings/BookingSummarySidebar';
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

const BOOKING_FORM_ID = 'booking-confirm-form';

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
  const parsedNumeric = Number(quantityInput);
  const previewQuantity =
    Number.isInteger(parsedNumeric) && parsedNumeric >= 1 && parsedNumeric <= MAX_BOOKING_TICKETS
      ? parsedNumeric
      : 0;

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
        <BookingStepper />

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
            <form
              id={BOOKING_FORM_ID}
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

            <BookingSummarySidebar
              event={event}
              quantity={previewQuantity}
              isSubmitting={createBookingMutation.isPending}
              formId={BOOKING_FORM_ID}
            />
          </div>
        )}
      </PageContainer>
    </section>
  );
}
