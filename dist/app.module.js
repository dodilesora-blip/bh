"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const mongoose_1 = require("@nestjs/mongoose");
const throttler_1 = require("@nestjs/throttler");
const schedule_1 = require("@nestjs/schedule");
const core_1 = require("@nestjs/core");
const setup_1 = require("@sentry/nestjs/setup");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const auth_module_1 = require("./auth/auth.module");
const users_module_1 = require("./users/users.module");
const properties_module_1 = require("./properties/properties.module");
const history_module_1 = require("./history/history.module");
const analytics_module_1 = require("./analytics/analytics.module");
const cloudinary_module_1 = require("./cloudinary/cloudinary.module");
const email_module_1 = require("./email/email.module");
const onboarding_module_1 = require("./onboarding/onboarding.module");
const notifications_module_1 = require("./notifications/notifications.module");
const saved_searches_module_1 = require("./saved-searches/saved-searches.module");
const reviews_module_1 = require("./reviews/reviews.module");
const user_interactions_module_1 = require("./user-interactions/user-interactions.module");
const recommendation_module_1 = require("./recommendations/recommendation.module");
const payments_module_1 = require("./payments/payments.module");
const ai_chat_module_1 = require("./ai-chat/ai-chat.module");
const chat_module_1 = require("./chat/chat.module");
const leads_module_1 = require("./leads/leads.module");
const appointments_module_1 = require("./appointments/appointments.module");
const hall_bookings_module_1 = require("./hall-bookings/hall-bookings.module");
const system_settings_module_1 = require("./system-settings/system-settings.module");
const bookings_module_1 = require("./bookings/bookings.module");
const reports_module_1 = require("./reports/reports.module");
const feedback_module_1 = require("./feedback/feedback.module");
const rooms_module_1 = require("./rooms/rooms.module");
const student_profiles_module_1 = require("./student-profiles/student-profiles.module");
const scholarships_module_1 = require("./scholarships/scholarships.module");
const essentials_module_1 = require("./essentials/essentials.module");
const languages_module_1 = require("./languages/languages.module");
const student_properties_module_1 = require("./student-properties/student-properties.module");
const split_payments_module_1 = require("./split-payments/split-payments.module");
const digital_lease_module_1 = require("./digital-lease/digital-lease.module");
const roommate_module_1 = require("./roommate/roommate.module");
const newsletter_module_1 = require("./newsletter/newsletter.module");
const insights_module_1 = require("./insights/insights.module");
const community_module_1 = require("./community/community.module");
const devices_module_1 = require("./devices/devices.module");
const checkout_module_1 = require("./checkout/checkout.module");
const geocoding_module_1 = require("./geocoding/geocoding.module");
const share_module_1 = require("./share/share.module");
const trust_module_1 = require("./trust/trust.module");
const host_messages_module_1 = require("./host-messages/host-messages.module");
const wishlists_module_1 = require("./wishlists/wishlists.module");
const admin_review_module_1 = require("./admin-review/admin-review.module");
const booking_issues_module_1 = require("./booking-issues/booking-issues.module");
const booking_changes_module_1 = require("./booking-changes/booking-changes.module");
const co_hosts_module_1 = require("./co-hosts/co-hosts.module");
const price_suggestions_module_1 = require("./price-suggestions/price-suggestions.module");
const translations_module_1 = require("./translations/translations.module");
const account_deletion_module_1 = require("./account-deletion/account-deletion.module");
const host_plans_module_1 = require("./host-plans/host-plans.module");
const team_module_1 = require("./team/team.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            setup_1.SentryModule.forRoot(),
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                envFilePath: '.env',
            }),
            mongoose_1.MongooseModule.forRootAsync({
                imports: [config_1.ConfigModule],
                useFactory: async (configService) => ({
                    uri: configService.get('MONGODB_URI'),
                    maxPoolSize: 50,
                    minPoolSize: 5,
                    serverSelectionTimeoutMS: 5000,
                    socketTimeoutMS: 45000,
                    connectTimeoutMS: 10000,
                    compressors: ['zlib'],
                }),
                inject: [config_1.ConfigService],
            }),
            schedule_1.ScheduleModule.forRoot(),
            throttler_1.ThrottlerModule.forRootAsync({
                imports: [config_1.ConfigModule],
                useFactory: (configService) => [
                    {
                        name: 'default',
                        ttl: 60 * 1000,
                        limit: 100,
                    },
                    {
                        name: 'notifications',
                        ttl: 60 * 1000,
                        limit: 200,
                    },
                ],
                inject: [config_1.ConfigService],
            }),
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            account_deletion_module_1.AccountDeletionModule,
            properties_module_1.PropertiesModule,
            history_module_1.HistoryModule,
            analytics_module_1.AnalyticsModule,
            cloudinary_module_1.CloudinaryModule,
            email_module_1.EmailModule,
            onboarding_module_1.OnboardingModule,
            notifications_module_1.NotificationsModule,
            saved_searches_module_1.SavedSearchesModule,
            reviews_module_1.ReviewsModule,
            user_interactions_module_1.UserInteractionsModule,
            recommendation_module_1.RecommendationModule,
            payments_module_1.PaymentsModule,
            ai_chat_module_1.AiChatModule,
            chat_module_1.ChatModule,
            leads_module_1.LeadsModule,
            appointments_module_1.AppointmentsModule,
            hall_bookings_module_1.HallBookingsModule,
            system_settings_module_1.SystemSettingsModule,
            bookings_module_1.BookingsModule,
            reports_module_1.ReportsModule,
            feedback_module_1.FeedbackModule,
            rooms_module_1.RoomsModule,
            student_profiles_module_1.StudentProfilesModule,
            scholarships_module_1.ScholarshipsModule,
            essentials_module_1.EssentialsModule,
            languages_module_1.LanguagesModule,
            student_properties_module_1.StudentPropertiesModule,
            split_payments_module_1.SplitPaymentsModule,
            digital_lease_module_1.DigitalLeaseModule,
            roommate_module_1.RoommateMatchingModule,
            newsletter_module_1.NewsletterModule,
            insights_module_1.InsightsModule,
            community_module_1.CommunityModule,
            devices_module_1.DevicesModule,
            checkout_module_1.CheckoutModule,
            geocoding_module_1.GeocodingModule,
            share_module_1.ShareModule,
            trust_module_1.TrustModule,
            host_messages_module_1.HostMessagesModule,
            wishlists_module_1.WishlistsModule,
            admin_review_module_1.AdminReviewModule,
            booking_issues_module_1.BookingIssuesModule,
            booking_changes_module_1.BookingChangesModule,
            co_hosts_module_1.CoHostsModule,
            price_suggestions_module_1.PriceSuggestionsModule,
            translations_module_1.TranslationsModule,
            host_plans_module_1.HostPlansModule,
            team_module_1.TeamModule,
        ],
        controllers: [app_controller_1.AppController],
        providers: [
            app_service_1.AppService,
            {
                provide: core_1.APP_GUARD,
                useClass: throttler_1.ThrottlerGuard,
            },
            {
                provide: core_1.APP_FILTER,
                useClass: setup_1.SentryGlobalFilter,
            },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map