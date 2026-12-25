"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var ViewingsService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ViewingsService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const appointment_schema_1 = require("./schemas/appointment.schema");
const property_schema_1 = require("../properties/schemas/property.schema");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_schema_1 = require("../notifications/schemas/notification.schema");
const WAT_OFFSET_MIN = 60;
const DURATION_MIN = 60;
const MIN_NOTICE_MIN = 60;
const MAX_AHEAD_DAYS = 60;
const OPEN = [appointment_schema_1.AppointmentStatus.SCHEDULED, appointment_schema_1.AppointmentStatus.RESCHEDULED];
let ViewingsService = ViewingsService_1 = class ViewingsService {
    appointmentModel;
    propertyModel;
    notifications;
    logger = new common_1.Logger(ViewingsService_1.name);
    remindersRunning = false;
    constructor(appointmentModel, propertyModel, notifications) {
        this.appointmentModel = appointmentModel;
        this.propertyModel = propertyModel;
        this.notifications = notifications;
    }
    async book(input, user) {
        if (!(0, mongoose_2.isValidObjectId)(input.propertyId))
            throw new common_1.NotFoundException('Listing not found');
        const property = await this.propertyModel
            .findById(input.propertyId)
            .select('title ownerId agentId listingType isActive')
            .lean()
            .exec();
        if (!property || property.isActive === false)
            throw new common_1.NotFoundException('Listing not found');
        if (property.listingType === 'short_term') {
            throw new common_1.BadRequestException('Viewings are for homes to rent or buy. Book this stay instead.');
        }
        const agentId = property.agentId ?? property.ownerId;
        if (!agentId)
            throw new common_1.BadRequestException('This listing has no one to show it yet.');
        if (String(agentId) === String(user._id) || String(property.ownerId) === String(user._id)) {
            throw new common_1.ForbiddenException('This is your own listing.');
        }
        const start = this.startOf(input);
        this.assertBookable(start);
        const already = await this.appointmentModel.exists({
            clientId: user._id,
            propertyId: property._id,
            status: { $in: OPEN },
            date: { $gte: new Date() },
        });
        if (already)
            throw new common_1.ConflictException('You already have a viewing booked for this home.');
        await this.assertAgentFree(agentId, start);
        const created = await this.appointmentModel.create({
            title: `Viewing: ${property.title ?? 'listing'}`.slice(0, 200),
            property: property.title,
            propertyId: property._id,
            agentId,
            clientId: user._id,
            clientName: input.name?.trim() || user.name || 'Client',
            clientEmail: input.email?.trim() || undefined,
            clientPhone: input.phone?.trim() || undefined,
            type: input.tourType ?? appointment_schema_1.AppointmentType.IN_PERSON,
            description: input.message?.trim().slice(0, 1000) || undefined,
            date: start,
            duration: DURATION_MIN,
            status: appointment_schema_1.AppointmentStatus.SCHEDULED,
        });
        const who = input.name?.trim() || user.name || 'Someone';
        await this.tell(String(agentId), {
            title: 'New viewing request',
            message: `${who} would like to visit ${property.title} on ${this.when(start, 'en')}. Confirm or suggest another time.`,
            fr: {
                title: 'Nouvelle demande de visite',
                message: `${who} souhaite visiter ${property.title} le ${this.when(start, 'fr')}. Confirmez ou proposez un autre horaire.`,
            },
            link: '/(tabs)/viewings',
            appointmentId: String(created._id),
            propertyId: String(property._id),
        });
        return created;
    }
    async mine(user) {
        return this.appointmentModel
            .find({ clientId: user._id })
            .populate('propertyId', 'title city address images price listingType')
            .populate('agentId', 'name profilePicture phoneNumber')
            .sort({ date: 1 })
            .limit(100)
            .lean()
            .exec();
    }
    async confirm(id, user) {
        const { appt, property } = await this.load(id, user, ['agent']);
        this.assertOpen(appt);
        if (new Date(appt.date).getTime() <= Date.now())
            throw new common_1.BadRequestException('This viewing time has passed.');
        const updated = await this.appointmentModel.findOneAndUpdate({ _id: appt._id, status: { $in: OPEN } }, { $set: { confirmedAt: new Date() } }, { new: true });
        if (!updated)
            throw new common_1.ConflictException('This viewing was just changed. Refresh and try again.');
        await this.tellClient(appt, {
            title: 'Your viewing is confirmed',
            message: `See you at ${property?.title ?? 'the property'} on ${this.when(appt.date, 'en')}.`,
            fr: { title: 'Votre visite est confirmée', message: `Rendez-vous à ${property?.title ?? 'la propriété'} le ${this.when(appt.date, 'fr')}.` },
        });
        return updated;
    }
    async reschedule(id, startsAt, user, reason) {
        const { appt, property } = await this.load(id, user, ['agent']);
        this.assertOpen(appt);
        const start = this.startOf({ startsAt });
        this.assertBookable(start);
        await this.assertAgentFree(appt.agentId, start, appt._id);
        const updated = await this.appointmentModel.findOneAndUpdate({ _id: appt._id, status: { $in: OPEN } }, {
            $set: { date: start, status: appointment_schema_1.AppointmentStatus.RESCHEDULED, confirmedAt: new Date(), reminderSent: false, hourReminderSent: false },
            $push: { rescheduleHistory: { from: appt.date, to: start, reason: reason?.trim().slice(0, 300) || 'Rescheduled' } },
        }, { new: true });
        if (!updated)
            throw new common_1.ConflictException('This viewing was just changed. Refresh and try again.');
        await this.tellClient(appt, {
            title: 'Your viewing has a new time',
            message: `Your visit to ${property?.title ?? 'the property'} is now on ${this.when(start, 'en')}.${reason ? ` ${reason}` : ''}`,
            fr: { title: 'Votre visite a un nouvel horaire', message: `Votre visite de ${property?.title ?? 'la propriété'} est maintenant le ${this.when(start, 'fr')}.${reason ? ` ${reason}` : ''}` },
        });
        return updated;
    }
    async cancel(id, user, reason) {
        const { appt, property, side } = await this.load(id, user, ['agent', 'client']);
        this.assertOpen(appt);
        const why = reason?.trim().slice(0, 500) || undefined;
        const updated = await this.appointmentModel.findOneAndUpdate({ _id: appt._id, status: { $in: OPEN } }, { $set: { status: appointment_schema_1.AppointmentStatus.CANCELLED, cancelledBy: side, ...(why ? { cancelReason: why } : {}) } }, { new: true });
        if (!updated)
            throw new common_1.ConflictException('This viewing was just changed. Refresh and try again.');
        const title = property?.title ?? 'the property';
        if (side === 'client') {
            await this.tell(String(appt.agentId), {
                title: 'A viewing was cancelled',
                message: `${appt.clientName} cancelled the visit to ${title} on ${this.when(appt.date, 'en')}.${why ? ` ${why}` : ''}`,
                fr: { title: 'Une visite a été annulée', message: `${appt.clientName} a annulé la visite de ${title} du ${this.when(appt.date, 'fr')}.${why ? ` ${why}` : ''}` },
                link: '/(tabs)/viewings',
                appointmentId: String(appt._id),
            });
        }
        else {
            await this.tellClient(appt, {
                title: 'Your viewing was cancelled',
                message: `Your visit to ${title} on ${this.when(appt.date, 'en')} was cancelled.${why ? ` ${why}` : ''} You can book another time.`,
                fr: { title: 'Votre visite a été annulée', message: `Votre visite de ${title} du ${this.when(appt.date, 'fr')} a été annulée.${why ? ` ${why}` : ''} Vous pouvez réserver un autre horaire.` },
            });
        }
        return updated;
    }
    async finish(id, user, outcome) {
        const { appt } = await this.load(id, user, ['agent']);
        this.assertOpen(appt);
        if (new Date(appt.date).getTime() > Date.now())
            throw new common_1.BadRequestException('This viewing hasn’t happened yet.');
        const status = outcome === 'completed' ? appointment_schema_1.AppointmentStatus.COMPLETED : appointment_schema_1.AppointmentStatus.NO_SHOW;
        const updated = await this.appointmentModel.findOneAndUpdate({ _id: appt._id, status: { $in: OPEN } }, { $set: { status } }, { new: true });
        if (!updated)
            throw new common_1.ConflictException('This viewing was just changed. Refresh and try again.');
        if (outcome === 'completed') {
            const property = appt.propertyId
                ? await this.propertyModel.findById(appt.propertyId).select('title').lean().exec()
                : null;
            const place = property?.title ?? 'the property';
            if (appt.clientId) {
                await this.tell(String(appt.clientId), {
                    title: 'How was your visit?',
                    message: `Tell others how the visit to ${place} went: review the agent who showed you around.`,
                    fr: { title: 'Comment s’est passée votre visite ?', message: `Dites aux autres comment s’est passée la visite de ${place} : évaluez l’agent qui vous a fait visiter.` },
                    link: `/review/agent/${String(appt.agentId)}`,
                    appointmentId: String(appt._id),
                });
            }
        }
        return updated;
    }
    async sendReminders(now = Date.now()) {
        if (this.remindersRunning)
            return 0;
        this.remindersRunning = true;
        let sent = 0;
        try {
            sent += await this.remind('day', {
                reminderSent: { $ne: true },
                date: { $gt: new Date(now + 3 * 3_600_000), $lte: new Date(now + 24 * 3_600_000) },
            });
            sent += await this.remind('hour', {
                hourReminderSent: { $ne: true },
                date: { $gt: new Date(now), $lte: new Date(now + 75 * 60_000) },
            });
        }
        catch (err) {
            this.logger.error(`Viewing reminders failed: ${err?.message}`);
        }
        finally {
            this.remindersRunning = false;
        }
        return sent;
    }
    async remind(kind, window) {
        const flag = kind === 'day' ? 'reminderSent' : 'hourReminderSent';
        let sent = 0;
        for (let i = 0; i < 200; i++) {
            const appt = await this.appointmentModel.findOneAndUpdate({ status: { $in: OPEN }, ...window }, { $set: { [flag]: true } }, { new: true }).lean().exec();
            if (!appt)
                break;
            const property = appt.propertyId
                ? await this.propertyModel.findById(appt.propertyId).select('title').lean().exec()
                : null;
            const place = property?.title ?? 'the property';
            const lieu = property?.title ?? 'la propriété';
            const en = this.when(appt.date, 'en');
            const fr = this.when(appt.date, 'fr');
            const soon = kind === 'hour';
            if (appt.clientId) {
                await this.tell(String(appt.clientId), {
                    title: soon ? 'Your viewing starts soon' : 'Your viewing is coming up',
                    message: `${place}, ${en}.${appt.confirmedAt ? '' : ' It isn’t confirmed yet.'}`,
                    fr: {
                        title: soon ? 'Votre visite commence bientôt' : 'Votre visite approche',
                        message: `${lieu}, ${fr}.${appt.confirmedAt ? '' : ' Elle n’est pas encore confirmée.'}`,
                    },
                    link: '/viewings',
                    appointmentId: String(appt._id),
                });
            }
            await this.tell(String(appt.agentId), {
                title: soon ? 'A viewing starts soon' : 'Viewing coming up',
                message: `${appt.clientName} · ${place}, ${en}.${appt.confirmedAt ? '' : ' You haven’t confirmed it yet.'}`,
                fr: {
                    title: soon ? 'Une visite commence bientôt' : 'Visite à venir',
                    message: `${appt.clientName} · ${lieu}, ${fr}.${appt.confirmedAt ? '' : ' Vous ne l’avez pas encore confirmée.'}`,
                },
                link: '/(tabs)/viewings',
                appointmentId: String(appt._id),
            });
            sent++;
        }
        return sent;
    }
    startOf(input) {
        if (input.startsAt)
            return new Date(input.startsAt);
        const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(input.viewingDate ?? ''));
        const time = /^(\d{1,2}):(\d{2})/.exec(String(input.viewingTime ?? ''));
        if (!day || !time)
            throw new common_1.BadRequestException('Choose a date and a time for the viewing.');
        const utc = Date.UTC(+day[1], +day[2] - 1, +day[3], +time[1], +time[2]) - WAT_OFFSET_MIN * 60_000;
        return new Date(utc);
    }
    assertBookable(start) {
        const t = start.getTime();
        if (!Number.isFinite(t))
            throw new common_1.BadRequestException('Choose a valid date and time.');
        if (t < Date.now() + MIN_NOTICE_MIN * 60_000)
            throw new common_1.BadRequestException('Choose a time at least an hour from now.');
        if (t > Date.now() + MAX_AHEAD_DAYS * 86_400_000)
            throw new common_1.BadRequestException(`Viewings can be booked up to ${MAX_AHEAD_DAYS} days ahead.`);
    }
    async assertAgentFree(agentId, start, except) {
        const end = new Date(start.getTime() + DURATION_MIN * 60_000);
        const clash = await this.appointmentModel.findOne({
            ...(except ? { _id: { $ne: except } } : {}),
            agentId,
            status: { $in: OPEN },
            date: { $lt: end, $gt: new Date(start.getTime() - 4 * 3_600_000) },
            $expr: { $gt: [{ $add: ['$date', { $multiply: [{ $ifNull: ['$duration', DURATION_MIN] }, 60_000] }] }, start] },
        }).select('_id').lean().exec();
        if (clash)
            throw new common_1.ConflictException('That time is already taken. Please choose another.');
    }
    assertOpen(appt) {
        if (!OPEN.includes(appt.status))
            throw new common_1.BadRequestException('This viewing is already closed.');
    }
    async load(id, user, allowed) {
        if (!(0, mongoose_2.isValidObjectId)(id))
            throw new common_1.NotFoundException('Viewing not found');
        const appt = await this.appointmentModel.findById(id).lean().exec();
        if (!appt)
            throw new common_1.NotFoundException('Viewing not found');
        const property = appt.propertyId
            ? await this.propertyModel.findById(appt.propertyId).select('title ownerId').lean().exec()
            : null;
        const me = String(user._id);
        const isAgent = String(appt.agentId) === me || (property && String(property.ownerId) === me) || user.role === 'admin';
        const isClient = !!appt.clientId && String(appt.clientId) === me;
        const side = isAgent && allowed.includes('agent') ? 'agent' : isClient && allowed.includes('client') ? 'client' : null;
        if (!side)
            throw new common_1.ForbiddenException('This isn’t your viewing.');
        return { appt, property, side };
    }
    when(date, lang) {
        const d = new Date(date);
        const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
        const day = d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Douala' });
        const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Douala' });
        return lang === 'fr' ? `${day} à ${time}` : `${day} at ${time}`;
    }
    async tellClient(appt, text) {
        if (!appt.clientId)
            return;
        await this.tell(String(appt.clientId), { ...text, link: '/viewings', appointmentId: String(appt._id) });
    }
    async tell(userId, n) {
        try {
            await this.notifications.create({
                userId,
                type: notification_schema_1.NotificationType.VIEWING,
                title: n.title,
                message: n.message,
                link: n.link,
                metadata: { appointmentId: n.appointmentId, ...(n.propertyId ? { propertyId: n.propertyId } : {}) },
            }, n.fr);
        }
        catch (err) {
            this.logger.warn(`Viewing ${n.appointmentId}: notification not sent: ${err?.message}`);
        }
    }
};
exports.ViewingsService = ViewingsService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_10_MINUTES, { name: 'viewing-reminders' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ViewingsService.prototype, "sendReminders", null);
exports.ViewingsService = ViewingsService = ViewingsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(appointment_schema_1.Appointment.name)),
    __param(1, (0, mongoose_1.InjectModel)(property_schema_1.Property.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, notifications_service_1.NotificationsService])
], ViewingsService);
//# sourceMappingURL=viewings.service.js.map