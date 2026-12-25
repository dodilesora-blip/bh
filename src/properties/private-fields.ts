/**
 * Listing fields only the owner, agent and admins may read: imported calendar links and the export
 * token open the host's calendar, and guests reach hosts through HoroHouse. Use it as the `select`
 * when a whole listing is populated for someone else.
 */
export const WITHOUT_PRIVATE = '-externalCalendars -icalExportToken -contactPhone -contactWhatsApp -contactEmail';
