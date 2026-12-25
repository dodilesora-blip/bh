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
var EmailService_1;
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmailService = void 0;
const unsubscribe_token_1 = require("../newsletter/unsubscribe-token");
const crypto_1 = require("crypto");
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const resend_1 = require("resend");
const user_schema_1 = require("../users/schemas/user.schema");
const email_kit_1 = require("./email-kit");
const host_emails_1 = require("./host-emails");
let EmailService = EmailService_1 = class EmailService {
    configService;
    userModel;
    logger = new common_1.Logger(EmailService_1.name);
    constructor(configService, userModel) {
        this.configService = configService;
        this.userModel = userModel;
    }
    get brandName() {
        return this.configService.get('BRAND_NAME', 'HoroHouse');
    }
    get frontendUrl() {
        return this.configService.get('FRONTEND_URL', 'https://horohouse.com');
    }
    get apiUrl() {
        return this.configService.get('API_URL', 'https://backend-hh-production.up.railway.app');
    }
    get footerLinks() {
        const c = (k, d) => this.configService.get(k, d);
        return {
            apps: {
                ios: c('IOS_APP_URL', 'https://apps.apple.com/app/id6821951355'),
                android: c('ANDROID_APP_URL', 'https://play.google.com/store/apps/details?id=com.horohouse.app'),
            },
            social: {
                facebook: c('SOCIAL_FACEBOOK_URL', 'https://facebook.com/horohouse'),
                tiktok: c('SOCIAL_TIKTOK_URL', 'https://www.tiktok.com/@horohouseofficiel'),
                linkedin: c('SOCIAL_LINKEDIN_URL', 'https://linkedin.com/company/horohouse'),
            },
        };
    }
    get supportEmail() {
        return this.configService.get('SUPPORT_EMAIL', 'support@horohouse.com');
    }
    async translatorFor(recipientEmail) {
        const fr = await this.isFrench(recipientEmail);
        return (en, frText) => (fr ? frText : en);
    }
    async isFrench(recipientEmail) {
        let fr = false;
        try {
            const email = String(recipientEmail ?? '').trim().toLowerCase();
            if (email && this.userModel) {
                const user = await this.userModel.findOne({ email }).select('appLanguage').lean().exec();
                fr = user?.appLanguage === 'fr';
            }
        }
        catch (err) {
            this.logger.warn(`Language lookup failed for an email, sending in English: ${err?.message}`);
        }
        return fr;
    }
    baseParams(t) {
        return {
            brandName: this.brandName,
            recipientName: '',
            frontendUrl: this.frontendUrl,
            t,
        };
    }
    signoff(t) {
        return t(`— The ${this.brandName} Team`, `— L'équipe ${this.brandName}`);
    }
    async sendWelcomeEmail(recipientEmail, recipientName) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Welcome to ${this.brandName}!`, `Bienvenue sur ${this.brandName} !`),
            text: t(`${this.hi(t, displayName)}\n\nWelcome to ${this.brandName}! Your account has been created successfully.\n\nGet started here: ${this.frontendUrl}\n\nIf you have any questions, just reply to this email.\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nBienvenue sur ${this.brandName} ! Votre compte a bien été créé.\n\nCommencez ici : ${this.frontendUrl}\n\nPour toute question, répondez simplement à cet e-mail.\n\n${this.signoff(t)}`),
            html: this.buildWelcomeTemplate({ ...this.baseParams(t), recipientName: displayName }),
        });
    }
    async sendPasswordResetEmail(recipientEmail, recipientName, resetToken) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        const resetUrl = `${this.frontendUrl}/auth/reset-password?token=${resetToken}`;
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Reset Your ${this.brandName} Password`, `Réinitialisez votre mot de passe ${this.brandName}`),
            text: t(`${this.hi(t, displayName)}\n\nWe received a request to reset your password.\n\nReset link: ${resetUrl}\n\nReset token: ${resetToken}\n\nThis link expires in 1 hour. If you didn't request this, ignore this email.\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nNous avons reçu une demande de réinitialisation de votre mot de passe.\n\nLien : ${resetUrl}\n\nCode : ${resetToken}\n\nCe lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.\n\n${this.signoff(t)}`),
            html: this.buildPasswordResetTemplate({ ...this.baseParams(t), recipientName: displayName, resetUrl, resetToken }),
        });
    }
    async sendHostListingInviteEmail(recipientEmail, recipientName, homeTitle, resetToken) {
        const t = await this.translatorFor(recipientEmail);
        const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const displayName = await this.greetName(recipientEmail, recipientName);
        const title = homeTitle?.trim() || t('your home', 'votre logement');
        const setUrl = resetToken ? `${this.frontendUrl}/auth/reset-password?token=${resetToken}` : null;
        const howToSignIn = setUrl
            ? t(`Open the HoroHouse app and sign in with this email: choose your password with the link below (valid 7 days), or tap "Continue with Google" if this is a Gmail address.`, `Ouvrez l'application HoroHouse et connectez-vous avec cet e-mail : choisissez votre mot de passe avec le lien ci-dessous (valable 7 jours), ou touchez « Continuer avec Google » s'il s'agit d'une adresse Gmail.`)
            : t('Open the HoroHouse app and sign in to your account as usual.', "Ouvrez l'application HoroHouse et connectez-vous à votre compte comme d'habitude.");
        const intro = t(`The HoroHouse team has set up "${title}" for you. It isn't visible to guests yet: check the photos, price and rules, change anything you like, then tap "Publish".`, `L'équipe HoroHouse a préparé « ${title} » pour vous. Il n'est pas encore visible des voyageurs : vérifiez les photos, le prix et les règles, modifiez ce que vous voulez, puis touchez « Publier ».`);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Your home is ready to publish on ${this.brandName}`, `Votre logement est prêt à être publié sur ${this.brandName}`),
            text: `${this.hi(t, displayName)}\n\n${intro}\n\n${howToSignIn}${setUrl ? `\n\n${setUrl}\n\n${t('Code for the app', "Code pour l'application")}: ${resetToken}` : ''}\n\n${this.signoff(t)}`,
            html: this.page(t, {
                art: 'key',
                title: t('Your home is ready to publish', 'Votre logement est prêt à être publié'),
                intro: `${esc(this.hi(t, displayName))}<br/>${esc(intro)}`,
                callout: { tone: 'blue', text: esc(howToSignIn) },
                cta: setUrl ? { href: setUrl, label: t('Choose my password', 'Choisir mon mot de passe') } : undefined,
                code: setUrl && resetToken ? { label: t('Code for the app', "Code pour l'application"), value: esc(resetToken) } : undefined,
                outro: this.signoff(t),
            }),
        });
    }
    async sendPasswordResetConfirmation(recipientEmail, recipientName) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Your ${this.brandName} Password Has Been Reset`, `Votre mot de passe ${this.brandName} a été réinitialisé`),
            text: t(`${this.hi(t, displayName)}\n\nYour ${this.brandName} password has been successfully reset.\n\nIf you did not make this change, contact support immediately.\n\nSign in: ${this.frontendUrl}/auth/signin\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nVotre mot de passe ${this.brandName} a bien été réinitialisé.\n\nSi vous n'êtes pas à l'origine de ce changement, contactez immédiatement le support.\n\nConnexion : ${this.frontendUrl}/auth/signin\n\n${this.signoff(t)}`),
            html: this.buildPasswordResetConfirmationTemplate({ ...this.baseParams(t), recipientName: displayName }),
        });
    }
    async sendAccountDeletedEmail(recipientEmail, recipientName, language) {
        const fr = language === 'fr';
        const t = (en, frText) => (fr ? frText : en);
        const displayName = await this.greetName(recipientEmail, recipientName);
        const what = t(`Your ${this.brandName} account and personal data have been deleted, as you asked.`, `Votre compte ${this.brandName} et vos données personnelles ont été supprimés, comme vous l'avez demandé.`);
        const kept = t('Past bookings, payments and contracts are kept without your details, because the law or the other person needs them.', "Les réservations, paiements et contrats passés sont conservés sans vos coordonnées, car la loi ou l'autre personne en a besoin.");
        const notYou = t('If you did not ask for this, reply to this email straight away.', "Si vous n'avez pas fait cette demande, répondez à cet e-mail sans attendre.");
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Your ${this.brandName} account has been deleted`, `Votre compte ${this.brandName} a été supprimé`),
            text: `${this.hi(t, displayName)}\n\n${what}\n\n${kept}\n\n${notYou}\n\n${this.signoff(t)}`,
            html: this.page(t, {
                art: 'idcard',
                title: t('Your account is deleted', 'Votre compte est supprimé'),
                intro: `${(0, email_kit_1.esc)(this.hi(t, displayName))}<br/>${what}`,
                callout: { tone: 'gray', text: kept },
                outro: `${notYou}<br/>${this.signoff(t)}`,
            }),
        });
    }
    async sendEmailVerification(recipientEmail, recipientName, verificationToken) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        const verificationUrl = `${this.apiUrl}/api/v1/auth/verify-email?token=${verificationToken}`;
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Verify your email address — ${this.brandName}`, `Confirmez votre adresse e-mail — ${this.brandName}`),
            text: t(`${this.hi(t, displayName)}\n\nVerify your email: ${verificationUrl}\n\nThis link expires in 24 hours.\n\nIf you didn't create an account, ignore this email.\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nConfirmez votre adresse e-mail : ${verificationUrl}\n\nCe lien expire dans 24 heures.\n\nSi vous n'avez pas créé de compte, ignorez cet e-mail.\n\n${this.signoff(t)}`),
            html: this.buildVerificationTemplate({ ...this.baseParams(t), recipientName: displayName, verificationUrl }),
        });
    }
    async sendOnboardingWelcome(recipientEmail, recipientName, onboardingUrl) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Complete Your ${this.brandName} Profile — Let's Get Started!`, `Complétez votre profil ${this.brandName} — c'est parti !`),
            text: t(`${this.hi(t, displayName)}\n\nWelcome to ${this.brandName}! Complete your profile here: ${onboardingUrl}\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nBienvenue sur ${this.brandName} ! Complétez votre profil ici : ${onboardingUrl}\n\n${this.signoff(t)}`),
            html: this.buildOnboardingWelcomeTemplate({ ...this.baseParams(t), recipientName: displayName, onboardingUrl }),
        });
    }
    async sendOnboardingComplete(recipientEmail, recipientName, userRole) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Welcome to ${this.brandName} — You're All Set!`, `Bienvenue sur ${this.brandName} — tout est prêt !`),
            text: t(`${this.hi(t, displayName)}\n\nYour ${this.brandName} profile is complete. Get started: ${this.frontendUrl}\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nVotre profil ${this.brandName} est complet. Commencez ici : ${this.frontendUrl}\n\n${this.signoff(t)}`),
            html: this.buildOnboardingCompleteTemplate({ ...this.baseParams(t), recipientName: displayName, userRole }),
        });
    }
    async sendSavedSearchNotification(recipientEmail, recipientName, searchName, newProperties, searchId) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        const count = newProperties.length;
        const searchUrl = `${this.frontendUrl}/saved-searches/${searchId}`;
        const manageSearchesUrl = `${this.frontendUrl}/saved-searches`;
        const one = count === 1;
        const propertyList = newProperties
            .map((p, i) => `${i + 1}. ${p.title}\n   ${p.type} - ${p.listingType}\n   ${p.city}, ${p.state}\n   ${t('Price', 'Prix')}: ${p.currency || 'XAF'} ${p.price.toLocaleString(t('en-US', 'fr-FR'))}\n   ${t('View', 'Voir')}: ${this.frontendUrl}/properties/${p._id}`)
            .join('\n\n');
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`${count} New ${one ? 'Property' : 'Properties'} Match Your "${searchName}" Search`, `${count} ${one ? 'nouveau logement correspond' : 'nouveaux logements correspondent'} à votre recherche « ${searchName} »`),
            text: t(`${this.hi(t, displayName)}\n\nWe found ${count} new ${one ? 'property' : 'properties'} matching "${searchName}"!\n\n${propertyList}\n\nView all: ${searchUrl}\nManage searches: ${manageSearchesUrl}\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nNous avons trouvé ${count} ${one ? 'nouveau logement' : 'nouveaux logements'} pour « ${searchName} » !\n\n${propertyList}\n\nTout voir : ${searchUrl}\nGérer mes recherches : ${manageSearchesUrl}\n\n${this.signoff(t)}`),
            html: this.buildSavedSearchNotificationTemplate({
                ...this.baseParams(t),
                recipientName: displayName,
                searchName,
                newProperties,
                searchUrl,
                manageSearchesUrl,
            }),
        });
    }
    async sendPropertyRemovedEmail(recipientEmail, recipientName, propertyTitle) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Your listing "${propertyTitle}" has been removed — ${this.brandName}`, `Votre annonce « ${propertyTitle} » a été retirée — ${this.brandName}`),
            text: t(`${this.hi(t, displayName)}\n\nYour listing "${propertyTitle}" has been removed following a community guidelines review.\n\nTo appeal, contact: ${this.supportEmail}\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\nVotre annonce « ${propertyTitle} » a été retirée après un examen au regard de nos règles communautaires.\n\nPour contester, écrivez à : ${this.supportEmail}\n\n${this.signoff(t)}`),
            html: this.buildPropertyRemovedTemplate({
                ...this.baseParams(t),
                recipientName: displayName,
                propertyTitle,
                supportEmail: this.supportEmail,
            }),
        });
    }
    async sendPropertyWarningEmail(recipientEmail, recipientName, propertyTitle, warningMessage, severity) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        const isFinal = severity === 'final_warning';
        await this.safeSendMail({
            to: recipientEmail,
            subject: isFinal
                ? t(`Final Warning: Action required on your ${this.brandName} listing`, `Dernier avertissement : action requise sur votre annonce ${this.brandName}`)
                : t(`Warning regarding your ${this.brandName} listing`, `Avertissement concernant votre annonce ${this.brandName}`),
            text: t(`${this.hi(t, displayName)}\n\n${isFinal ? 'Final warning' : 'Warning'} regarding "${propertyTitle}".\n\n${warningMessage}\n\nContact support: ${this.supportEmail}\n\n${this.signoff(t)}`, `${this.hi(t, displayName)}\n\n${isFinal ? 'Dernier avertissement' : 'Avertissement'} concernant « ${propertyTitle} ».\n\n${warningMessage}\n\nContacter le support : ${this.supportEmail}\n\n${this.signoff(t)}`),
            html: this.buildPropertyWarningTemplate({
                ...this.baseParams(t),
                recipientName: displayName,
                propertyTitle,
                warningMessage,
                isFinal,
                supportEmail: this.supportEmail,
            }),
        });
    }
    async sendBookingConfirmationEmail(recipientEmail, recipientName, params) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Booking confirmed — ${params.propertyTitle}`, `Réservation confirmée — ${params.propertyTitle}`),
            text: t(`Booking confirmed for ${params.propertyTitle}. Check-in: ${params.checkIn}, Check-out: ${params.checkOut}. Total: ${params.currency} ${params.totalAmount}.`, `Réservation confirmée pour ${params.propertyTitle}. Arrivée : ${params.checkIn}, départ : ${params.checkOut}. Total : ${params.currency} ${params.totalAmount}.`),
            html: this.buildBookingConfirmationTemplate({ displayName, t, ...params }),
        });
    }
    async sendPaymentRequestEmail(recipientEmail, recipientName, params) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Complete your payment — ${params.propertyTitle}`, `Finalisez votre paiement — ${params.propertyTitle}`),
            text: t(`Complete your payment of ${params.currency} ${params.totalAmount} for ${params.propertyTitle}. Pay here: ${params.paymentLink}`, `Finalisez votre paiement de ${params.currency} ${params.totalAmount} pour ${params.propertyTitle}. Payer ici : ${params.paymentLink}`),
            html: this.buildPaymentRequestTemplate({ displayName, t, ...params }),
        });
    }
    async sendHostNewBookingEmail(recipientEmail, recipientName, params) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`New booking request — ${params.propertyTitle}`, `Nouvelle demande de réservation — ${params.propertyTitle}`),
            text: t(`${params.guestName} requested to book ${params.propertyTitle} from ${params.checkIn} to ${params.checkOut}.`, `${params.guestName} souhaite réserver ${params.propertyTitle} du ${params.checkIn} au ${params.checkOut}.`),
            html: this.buildHostNewBookingTemplate({ displayName, t, ...params }),
        });
    }
    async sendHostEmail(recipientEmail, recipientName, kind, data) {
        const fr = await this.isFrench(recipientEmail);
        const t = (en, frText) => (fr ? frText : en);
        const site = this.frontendUrl.replace(/\/$/, '');
        const loc = fr ? '/fr' : '/en';
        const links = {
            booking: data.bookingId ? `${site}${loc}/dashboard/host/bookings/${data.bookingId}` : `${site}${loc}/dashboard/host/bookings`,
            bookings: `${site}${loc}/dashboard/host/bookings`,
            earnings: `${site}${loc}/dashboard/earnings`,
            calendar: `${site}${loc}/dashboard/host/calendar`,
        };
        const first = await this.greetName(recipientEmail, recipientName);
        const mail = (0, host_emails_1.hostEmail)(kind, data, { t, fr, name: first, links });
        await this.safeSendMail({
            to: recipientEmail,
            subject: mail.subject,
            text: `${mail.text}

${this.brandName}`,
            html: this.frameHtml((0, email_kit_1.body)(mail.parts), t, {
                preheader: mail.preheader,
                reason: t('You get this email because you host on HoroHouse.', 'Vous recevez cet e-mail car vous êtes hôte sur HoroHouse.'),
                host: true,
            }),
        });
    }
    frameHtml(inner, t, o = {}) {
        const site = this.frontendUrl.replace(/\/$/, '');
        const { apps, social } = this.footerLinks;
        return (0, email_kit_1.frame)({
            brandName: this.brandName,
            assetBase: site,
            preheader: o.preheader,
            reason: o.reason,
            apps: { ...apps, label: t('Get the HoroHouse app', "Téléchargez l'application HoroHouse") },
            social,
            links: [
                { label: t('Help centre', 'Centre d’aide'), href: `${site}/support` },
                ...(o.host ? [{ label: t('My bookings', 'Mes réservations'), href: `${site}/dashboard/host/bookings` }] : []),
                { label: t('Contact us', 'Nous contacter'), href: `mailto:${this.supportEmail}` },
            ],
        }, inner);
    }
    getResendClient() {
        const apiKey = this.configService.get('RESEND_API_KEY');
        if (!apiKey)
            throw new Error('RESEND_API_KEY is not configured');
        return new resend_1.Resend(apiKey);
    }
    async safeSendMail(options) {
        this.logger.log(`Sending email to: ${options.to} | Subject: ${options.subject}`);
        try {
            const resend = this.getResendClient();
            const from = this.configService.get('FROM_EMAIL', 'HoroHouse <onboarding@resend.dev>');
            const { data, error } = await resend.emails.send({
                from,
                to: options.to,
                subject: options.subject,
                html: options.html,
                text: options.text,
            });
            if (error) {
                this.logger.error(`❌ Resend error: ${error.message}`);
                return;
            }
            this.logger.log(`✅ Email sent: ${data?.id}`);
        }
        catch (error) {
            this.logger.error(`❌ Failed to send email: ${error.message}`, error.stack);
        }
    }
    page(t, parts, o = {}) {
        return this.frameHtml((0, email_kit_1.body)(parts), t, o);
    }
    money(amount, currency, t) {
        return `${Number(amount || 0).toLocaleString(t('en-US', 'fr-FR'))} ${(0, email_kit_1.esc)(currency || 'XAF')}`;
    }
    async greetName(recipientEmail, given) {
        const first = (raw) => {
            const s = String(raw ?? '').trim();
            if (!s || s.includes('@') || /^[+\d\s()-]{6,}$/.test(s) || /^(there|user|guest|undefined|null)$/i.test(s))
                return '';
            const word = s.split(/\s+/)[0];
            return word.charAt(0).toUpperCase() + word.slice(1);
        };
        const direct = first(given);
        if (direct)
            return direct;
        try {
            const email = String(recipientEmail ?? '').trim().toLowerCase();
            if (email && this.userModel) {
                const user = await this.userModel.findOne({ email }).select('name').lean().exec();
                return first(user?.name);
            }
        }
        catch {
        }
        return '';
    }
    hi(t, name) {
        return t(name ? `Hi ${name},` : 'Hi,', name ? `Bonjour ${name},` : 'Bonjour,');
    }
    buildWelcomeTemplate(p) {
        const { t } = p;
        const n = (0, email_kit_1.esc)(p.recipientName);
        return this.page(t, {
            art: 'house',
            title: t(n ? `Welcome, ${n}!` : 'Welcome!', n ? `Bienvenue, ${n} !` : 'Bienvenue !'),
            intro: t(`We're excited to have you on board. Your ${p.brandName} account is ready.`, `Nous sommes ravis de vous compter parmi nous. Votre compte ${p.brandName} est prêt.`),
            checklist: {
                title: t('What you can do now', 'Ce que vous pouvez faire'),
                items: [
                    t('Find homes, rooms and event halls near you', 'Trouver logements, chambres et salles de fête près de chez vous'),
                    t('Save favourites and get alerts', 'Enregistrer vos favoris et recevoir des alertes'),
                    t('Book and pay safely in the app', "Réserver et payer en toute sécurité dans l'application"),
                ],
            },
            cta: { href: p.frontendUrl, label: t('Get Started', 'Commencer') },
            outro: `${t('If you have any questions, just reply to this email.', 'Pour toute question, répondez simplement à cet e-mail.')}<br/>${this.signoff(t)}`,
        }, { preheader: t('Your account is ready.', 'Votre compte est prêt.') });
    }
    buildPasswordResetTemplate(p) {
        const { t } = p;
        return this.page(t, {
            art: 'lock',
            title: t('Reset Your Password', 'Réinitialisez votre mot de passe'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${t(`We received a request to reset your ${p.brandName} password. Tap below to create a new one. This link expires in <strong>1 hour</strong>.`, `Nous avons reçu une demande de réinitialisation de votre mot de passe ${p.brandName}. Touchez ci-dessous pour en créer un nouveau. Ce lien expire dans <strong>1 heure</strong>.`)}`,
            cta: { href: p.resetUrl, label: t('Reset Password', 'Réinitialiser le mot de passe') },
            rawLink: { label: t("If the button doesn't work, copy and paste this link:", 'Si le bouton ne fonctionne pas, copiez et collez ce lien :'), href: p.resetUrl },
            code: { label: t('Mobile App Reset Token', "Code de réinitialisation pour l'application"), value: (0, email_kit_1.esc)(p.resetToken) },
            outro: `${t("<strong>Didn't request this?</strong> You can safely ignore this email.", "<strong>Vous n'avez rien demandé ?</strong> Vous pouvez ignorer cet e-mail.")}<br/>${this.signoff(t)}`,
        }, { reason: t('This link can only be used once and expires in 1 hour.', "Ce lien n'est utilisable qu'une fois et expire dans 1 heure.") });
    }
    buildPasswordResetConfirmationTemplate(p) {
        const { t } = p;
        return this.page(t, {
            art: 'shield',
            badge: { text: t('Password changed', 'Mot de passe modifié'), tone: 'green' },
            title: t('Password Successfully Reset', 'Mot de passe réinitialisé'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${t(`Your ${p.brandName} password has been successfully reset. You can now sign in with your new password.`, `Votre mot de passe ${p.brandName} a bien été réinitialisé. Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.`)}`,
            callout: { tone: 'red', text: t('<strong>Security alert:</strong> If you did not make this change, contact support immediately.', "<strong>Alerte de sécurité :</strong> si vous n'êtes pas à l'origine de ce changement, contactez immédiatement le support.") },
            cta: { href: `${p.frontendUrl}/auth/signin`, label: t('Sign In Now', 'Se connecter') },
            outro: this.signoff(t),
        });
    }
    buildVerificationTemplate(p) {
        const { t } = p;
        return this.page(t, {
            art: 'mail',
            title: t('Verify your email address', 'Confirmez votre adresse e-mail'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${t(`Please verify your email address to secure your ${p.brandName} account. This link expires in <strong>24 hours</strong>.`, `Confirmez votre adresse e-mail pour sécuriser votre compte ${p.brandName}. Ce lien expire dans <strong>24 heures</strong>.`)}`,
            cta: { href: p.verificationUrl, label: t('Verify Email Address', "Confirmer l'adresse e-mail") },
            rawLink: { label: t("If the button doesn't work, copy and paste this link:", 'Si le bouton ne fonctionne pas, copiez et collez ce lien :'), href: p.verificationUrl },
            outro: `${t("If you didn't create an account, you can safely ignore this email.", "Si vous n'avez pas créé de compte, vous pouvez ignorer cet e-mail.")}<br/>${this.signoff(t)}`,
        });
    }
    buildOnboardingWelcomeTemplate(p) {
        const { t } = p;
        return this.page(t, {
            art: 'clipboard',
            title: t('Complete Your Profile Setup', 'Complétez votre profil'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${t(`Welcome to ${p.brandName}! To get the most out of the platform, please complete your profile — it only takes a few minutes.`, `Bienvenue sur ${p.brandName} ! Pour profiter pleinement de la plateforme, complétez votre profil : cela ne prend que quelques minutes.`)}`,
            cta: { href: p.onboardingUrl, label: t('Complete Profile Setup', 'Compléter mon profil') },
            outro: `${t('This will help us personalise your experience and show you the best matching properties.', 'Cela nous aide à personnaliser votre expérience et à vous montrer les logements qui vous correspondent le mieux.')}<br/>${this.signoff(t)}`,
        });
    }
    buildOnboardingCompleteTemplate(p) {
        const { t } = p;
        return this.page(t, {
            art: 'trophy',
            title: t("You're All Set!", 'Tout est prêt !'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${t(`Your ${p.brandName} profile is complete. As a <strong>${(0, email_kit_1.esc)(p.userRole)}</strong>, you can now:`, `Votre profil ${p.brandName} est complet. En tant que <strong>${(0, email_kit_1.esc)(p.userRole)}</strong>, vous pouvez maintenant :`)}`,
            checklist: {
                title: '',
                items: [
                    t('Browse and search properties', 'Parcourir et rechercher des logements'),
                    t('Save favourites and get notifications', 'Enregistrer vos favoris et recevoir des notifications'),
                    t('Contact hosts and schedule viewings', 'Contacter des hôtes et planifier des visites'),
                    t('Manage your preferences', 'Gérer vos préférences'),
                ],
            },
            cta: { href: p.frontendUrl, label: t('Start Exploring', 'Commencer à explorer') },
            outro: `${t('Our support team is here if you need anything.', 'Notre équipe support est là si vous avez besoin de quoi que ce soit.')}<br/>${this.signoff(t)}`,
        });
    }
    buildSavedSearchNotificationTemplate(p) {
        const { t } = p;
        const count = p.newProperties.length;
        const one = count === 1;
        const cover = (prop) => {
            const img = prop.images?.[0];
            const url = typeof img === 'string' ? img : img?.url;
            return typeof url === 'string' && /^https:\/\//.test(url) ? (0, email_kit_1.esc)(url) : undefined;
        };
        return this.page(t, {
            art: 'search',
            title: t(`${count} New ${one ? 'Property' : 'Properties'} Found!`, `${count} ${one ? 'nouveau logement trouvé' : 'nouveaux logements trouvés'} !`),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${t(`We found ${count} new ${one ? 'property' : 'properties'} matching your saved search "<strong>${(0, email_kit_1.esc)(p.searchName)}</strong>".`, `Nous avons trouvé ${count} ${one ? 'nouveau logement' : 'nouveaux logements'} pour votre recherche enregistrée « <strong>${(0, email_kit_1.esc)(p.searchName)}</strong> ».`)}`,
            listings: p.newProperties.map((prop) => ({
                href: `${p.frontendUrl}/properties/${(0, email_kit_1.esc)(prop._id)}`,
                title: (0, email_kit_1.esc)(prop.title),
                sub: (0, email_kit_1.esc)([prop.city, prop.state].filter(Boolean).join(', ')),
                price: this.money(prop.price, prop.currency, t),
                image: cover(prop),
            })),
            cta: { href: p.searchUrl, label: t('View All Matches', 'Voir tous les résultats') },
            secondary: { href: p.manageSearchesUrl, label: t('Manage Saved Searches', 'Gérer mes recherches') },
            outro: this.signoff(t),
        }, { reason: t(`You're receiving this because you saved a search on ${p.brandName}.`, `Vous recevez cet e-mail car vous avez enregistré une recherche sur ${p.brandName}.`) });
    }
    buildPropertyRemovedTemplate(p) {
        const { t } = p;
        const title = (0, email_kit_1.esc)(p.propertyTitle);
        return this.page(t, {
            art: 'shield',
            badge: { text: t('Listing removed', 'Annonce retirée'), tone: 'red' },
            title: t('Listing Removed', 'Annonce retirée'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${t(`Your listing <strong>"${title}"</strong> has been permanently removed following a community guidelines review.`, `Votre annonce <strong>« ${title} »</strong> a été définitivement retirée après un examen au regard de nos règles communautaires.`)}`,
            callout: { tone: 'gray', text: t('If you believe this was a mistake, please contact our support team.', "Si vous pensez qu'il s'agit d'une erreur, contactez notre équipe support.") },
            cta: { href: `mailto:${p.supportEmail}`, label: t('Contact Support', 'Contacter le support') },
            outro: this.signoff(t),
        });
    }
    buildPropertyWarningTemplate(p) {
        const { t } = p;
        const title = (0, email_kit_1.esc)(p.propertyTitle);
        return this.page(t, {
            art: 'bell',
            badge: p.isFinal ? { text: t('Final warning', 'Dernier avertissement'), tone: 'red' } : { text: t('Warning', 'Avertissement'), tone: 'amber' },
            title: t(`About "${title}"`, `À propos de « ${title} »`),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.recipientName))}<br/>${p.isFinal
                ? t('This is a <strong>final warning</strong> regarding your listing.', 'Ceci est un <strong>dernier avertissement</strong> concernant votre annonce.')
                : t('We are issuing a <strong>warning</strong> regarding your listing.', 'Nous vous adressons un <strong>avertissement</strong> concernant votre annonce.')}`,
            quote: { label: t('Our message', 'Notre message'), text: (0, email_kit_1.esc)(p.warningMessage).replace(/\n/g, '<br/>') },
            callout: {
                tone: p.isFinal ? 'red' : 'amber',
                text: p.isFinal
                    ? t('Please take <strong>immediate action</strong>. Continued non-compliance may result in permanent removal of your listing.', "Merci d'agir <strong>immédiatement</strong>. Sans mise en conformité, votre annonce pourra être définitivement retirée.")
                    : t('Please review your listing and make the necessary updates to comply with our community guidelines.', 'Vérifiez votre annonce et apportez les modifications nécessaires pour respecter nos règles communautaires.'),
            },
            cta: { href: `${p.frontendUrl}/dashboard/properties`, label: t('Review My Listings', 'Voir mes annonces') },
            secondary: { href: `mailto:${p.supportEmail}`, label: t('Contact Support', 'Contacter le support') },
            outro: t(`— The ${p.brandName} Trust &amp; Safety Team`, `— L'équipe Confiance et sécurité ${p.brandName}`),
        }, { reason: t(`This message was sent because a report was filed against one of your listings on ${p.brandName}.`, `Ce message vous est envoyé suite à un signalement concernant l'une de vos annonces sur ${p.brandName}.`) });
    }
    buildBookingConfirmationTemplate(p) {
        const { t } = p;
        const title = (0, email_kit_1.esc)(p.propertyTitle);
        return this.page(t, {
            art: 'calendar',
            badge: { text: t('Confirmed', 'Confirmée'), tone: 'green' },
            title: t('Your booking is confirmed!', 'Votre réservation est confirmée !'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.displayName))}<br/>${t(`Your stay at <strong>${title}</strong> is confirmed.`, `Votre séjour à <strong>${title}</strong> est confirmé.`)}`,
            card: {
                heading: title,
                rows: [
                    [t('Check-in', 'Arrivée'), (0, email_kit_1.esc)(p.checkIn)],
                    [t('Check-out', 'Départ'), (0, email_kit_1.esc)(p.checkOut)],
                    [t('Nights', 'Nuits'), String(p.nights)],
                    [t('Total paid', 'Total payé'), this.money(p.totalAmount, p.currency, t)],
                ],
            },
            cta: { href: `${this.frontendUrl}/bookings/${encodeURIComponent(p.bookingId)}`, label: t('View Booking', 'Voir la réservation') },
            outro: this.signoff(t),
        }, { preheader: t(`${p.propertyTitle} · ${p.checkIn} → ${p.checkOut}`, `${p.propertyTitle} · ${p.checkIn} → ${p.checkOut}`) });
    }
    buildPaymentRequestTemplate(p) {
        const { t } = p;
        const title = (0, email_kit_1.esc)(p.propertyTitle);
        return this.page(t, {
            art: 'coins',
            badge: { text: t('Payment pending', 'Paiement en attente'), tone: 'amber' },
            title: t('Complete your booking payment', 'Finalisez le paiement de votre réservation'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.displayName))}<br/>${t(`Your booking for <strong>${title}</strong> (${(0, email_kit_1.esc)(p.checkIn)} → ${(0, email_kit_1.esc)(p.checkOut)}) is pending payment.`, `Votre réservation pour <strong>${title}</strong> (${(0, email_kit_1.esc)(p.checkIn)} → ${(0, email_kit_1.esc)(p.checkOut)}) attend votre paiement.`)}`,
            money: { rows: [{ label: t('To pay', 'À payer'), value: this.money(p.totalAmount, p.currency, t), strong: true }] },
            callout: { tone: 'amber', text: t(`This link expires in ${p.expiresInHours} hours.`, `Ce lien expire dans ${p.expiresInHours} heures.`) },
            cta: { href: p.paymentLink, label: t('Pay Now', 'Payer maintenant') },
            outro: t('If you did not make this booking, ignore this email.', "Si vous n'avez pas fait cette réservation, ignorez cet e-mail."),
        });
    }
    buildHostNewBookingTemplate(p) {
        const { t } = p;
        const title = (0, email_kit_1.esc)(p.propertyTitle);
        const guest = (0, email_kit_1.esc)(p.guestName);
        return this.page(t, {
            art: 'key',
            badge: { text: t('Action needed', 'Action requise'), tone: 'amber' },
            title: t('New booking request', 'Nouvelle demande de réservation'),
            intro: `${(0, email_kit_1.esc)(this.hi(t, p.displayName))}<br/>${t(`<strong>${guest}</strong> has requested to book <strong>${title}</strong>.`, `<strong>${guest}</strong> souhaite réserver <strong>${title}</strong>.`)}`,
            card: {
                heading: title,
                rows: [
                    [t('Check-in', 'Arrivée'), (0, email_kit_1.esc)(p.checkIn)],
                    [t('Check-out', 'Départ'), (0, email_kit_1.esc)(p.checkOut)],
                    [t('Amount', 'Montant'), this.money(p.totalAmount, p.currency, t)],
                ],
            },
            cta: { href: `${this.frontendUrl}/hosting/bookings/${encodeURIComponent(p.bookingId)}`, label: t('Review Request', 'Voir la demande') },
        });
    }
    async sendNewsletterConfirm(recipientEmail) {
        const t = await this.translatorFor(recipientEmail);
        const href = `${this.apiUrl}/api/v1/newsletter/confirm?email=${encodeURIComponent(recipientEmail)}&token=${(0, unsubscribe_token_1.confirmToken)(recipientEmail)}`;
        const intro = t('Press the button to receive the HoroHouse newsletter. If you didn’t ask for it, ignore this email: you won’t get another.', 'Appuyez sur le bouton pour recevoir la newsletter HoroHouse. Si vous n’avez rien demandé, ignorez cet e-mail : vous n’en recevrez pas d’autre.');
        await this.safeSendMail({
            to: recipientEmail,
            subject: t('Confirm your subscription', 'Confirmez votre inscription'),
            text: `${intro}\n\n${href}`,
            html: this.page(t, { art: 'chat', title: t('Confirm your subscription', 'Confirmez votre inscription'), intro, cta: { href, label: t('Confirm', 'Confirmer') }, outro: this.signoff(t) }),
        });
    }
    async sendNewsletterWelcome(recipientEmail) {
        const t = await this.translatorFor(recipientEmail);
        await this.safeSendMail({
            to: recipientEmail,
            subject: t(`Welcome to the ${this.brandName} Newsletter!`, `Bienvenue dans la newsletter ${this.brandName} !`),
            text: t(`Thanks for subscribing! You'll now receive the latest property listings and exclusive deals from ${this.brandName}.`, `Merci de votre inscription ! Vous recevrez désormais les dernières annonces et les offres exclusives de ${this.brandName}.`),
            html: this.page(t, {
                art: 'gift',
                title: t("You're on the list!", 'Vous êtes inscrit !'),
                intro: t(`Thanks for subscribing to the <strong>${this.brandName}</strong> newsletter.`, `Merci de vous être inscrit à la newsletter <strong>${this.brandName}</strong>.`),
                checklist: {
                    title: t("You'll be the first to hear about:", 'Vous serez le premier informé de :'),
                    items: [
                        t('New property listings across Africa', 'Nouveaux logements partout en Afrique'),
                        t('Exclusive deals and price drops', 'Offres exclusives et baisses de prix'),
                        t('Market insights and real estate tips', 'Tendances du marché et conseils immobiliers'),
                    ],
                },
                cta: { href: this.frontendUrl, label: t('Browse Properties', 'Voir les logements') },
                outro: this.signoff(t),
            }, {
                reason: `${t('You can unsubscribe at any time by clicking', 'Vous pouvez vous désinscrire à tout moment en cliquant')} <a href="${this.apiUrl}/api/v1/newsletter/unsubscribe?email=${encodeURIComponent(recipientEmail)}&token=${(0, unsubscribe_token_1.unsubscribeToken)(recipientEmail)}" style="color:#5B6475;">${t('here', 'ici')}</a>.`,
            }),
        });
    }
    async sendAdminNotificationEmail(recipientEmail, recipientName, title, message, link) {
        const t = await this.translatorFor(recipientEmail);
        const displayName = await this.greetName(recipientEmail, recipientName);
        await this.safeSendMail(this.adminMail(t, recipientEmail, displayName, title, message, link));
    }
    adminMail(t, to, name, title, message, link) {
        return {
            to,
            subject: `${title} — ${this.brandName}`,
            text: `${this.hi(t, name)}\n\n${message}\n\n${link ? `${t('View more', 'En savoir plus')}: ${this.frontendUrl}${link}` : ''}\n\n${this.signoff(t)}`,
            html: this.buildAdminNotificationTemplate({
                ...this.baseParams(t),
                recipientName: name,
                title,
                message,
                link: link ? `${this.frontendUrl}${link}` : undefined,
            }),
        };
    }
    async sendAdminNotificationBatch(people, mail, key, pause = (ms) => new Promise((r) => setTimeout(r, ms))) {
        const from = this.configService.get('FROM_EMAIL', 'HoroHouse <onboarding@resend.dev>');
        const local = /^https?:\/\/(localhost|127\.)/.test(this.frontendUrl) ? this.frontendUrl : '';
        const fix = (s) => (local && s ? s.split(local).join('https://www.horohouse.com') : s ?? '');
        const mails = [];
        for (const p of people) {
            const t = (en, fr) => (p.appLanguage === 'fr' ? fr : en);
            const m = this.adminMail(t, p.email, await this.greetName(p.email, p.name), mail.title, mail.message, mail.link);
            mails.push({ from, to: m.to, subject: m.subject, text: fix(m.text), html: fix(m.html) });
        }
        const idempotencyKey = `${key}-${(0, crypto_1.createHash)('sha256').update(JSON.stringify(mails)).digest('hex').slice(0, 40)}`;
        let why = 'provider';
        for (let i = 0; i < 4; i++) {
            try {
                const { data, error } = await this.getResendClient().batch.send(mails, { idempotencyKey, batchValidation: 'permissive' });
                if (!error) {
                    const failed = data?.errors?.length ?? 0;
                    return { sent: mails.length - failed, failed };
                }
                why = error.name;
                if (why === 'daily_quota_exceeded')
                    return { sent: 0, failed: 0, wait: 'daily', why };
                if (why === 'monthly_quota_exceeded')
                    return { sent: 0, failed: 0, wait: 'monthly', why };
                this.logger.warn(`Email group refused: ${why}`);
                if (!['rate_limit_exceeded', 'application_error', 'internal_server_error', 'concurrent_idempotent_requests'].includes(why))
                    break;
            }
            catch (e) {
                this.logger.warn(`Email group failed: ${e?.message}`);
            }
            await pause(1500 * 2 ** i);
        }
        return { sent: 0, failed: 0, wait: 'later', why };
    }
    buildAdminNotificationTemplate(p) {
        return this.page(p.t, {
            art: 'chat',
            title: (0, email_kit_1.esc)(p.title),
            intro: `${(0, email_kit_1.esc)(this.hi(p.t, p.recipientName))}<br/>${(0, email_kit_1.esc)(p.message).replace(/\n/g, '<br/>')}`,
            cta: p.link ? { href: p.link, label: p.t('View Details', 'Voir les détails') } : undefined,
            outro: this.signoff(p.t),
        });
    }
};
exports.EmailService = EmailService;
exports.EmailService = EmailService = EmailService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __param(1, (0, mongoose_1.InjectModel)(user_schema_1.User.name)),
    __metadata("design:paramtypes", [config_1.ConfigService, typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object])
], EmailService);
//# sourceMappingURL=email.service.js.map