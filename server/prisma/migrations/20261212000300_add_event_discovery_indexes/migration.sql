-- CreateIndex
CREATE INDEX "events_status_deleted_at_event_date_time_idx" ON "events"("status", "deleted_at", "event_date_time");

-- CreateIndex
CREATE INDEX "events_category_idx" ON "events"("category");

-- CreateIndex
CREATE INDEX "events_ticket_price_paise_idx" ON "events"("ticket_price_paise");

