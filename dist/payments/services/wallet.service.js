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
var WalletService_1;
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletService = void 0;
const common_1 = require("@nestjs/common");
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
const schedule_1 = require("@nestjs/schedule");
const momo_util_1 = require("../../checkout/momo.util");
const wallet_schema_1 = require("../schemas/wallet.schema");
const camerpay_service_1 = require("../services/camerpay.service");
const notifications_service_1 = require("../../notifications/notifications.service");
const notification_schema_1 = require("../../notifications/schemas/notification.schema");
const transaction_schema_1 = require("../schemas/transaction.schema");
let WalletService = WalletService_1 = class WalletService {
    walletModel;
    transactionModel;
    camerPayService;
    notificationsService;
    logger = new common_1.Logger(WalletService_1.name);
    MIN_WITHDRAWAL = 5_000;
    PAYOUT_METHOD_WAIT_MS = 24 * 3_600_000;
    COMMISSION_RATES = {
        PROPERTY_SALE: 0.05,
        PROPERTY_RENTAL: 0.10,
        REFERRAL: 0.02,
    };
    constructor(walletModel, transactionModel, camerPayService, notificationsService) {
        this.walletModel = walletModel;
        this.transactionModel = transactionModel;
        this.camerPayService = camerPayService;
        this.notificationsService = notificationsService;
    }
    async getOrCreateWallet(userId) {
        let wallet = await this.walletModel.findOne({ userId: new mongoose_2.Types.ObjectId(userId) });
        if (!wallet) {
            wallet = new this.walletModel({
                userId: new mongoose_2.Types.ObjectId(userId),
                balance: 0,
                pendingBalance: 0,
                totalEarned: 0,
                totalWithdrawn: 0,
                transactions: [],
            });
            await wallet.save();
            this.logger.log(`Wallet created for user: ${userId}`);
        }
        return wallet;
    }
    async getWallet(userId) {
        const wallet = await this.walletModel.findOne({ userId: new mongoose_2.Types.ObjectId(userId) });
        if (!wallet)
            throw new common_1.NotFoundException('Wallet not found');
        return wallet;
    }
    async creditWallet(userId, amount, description, reference, transactionId) {
        const wallet = await this.getOrCreateWallet(userId);
        const tx = {
            type: wallet_schema_1.WalletTransactionType.CREDIT,
            amount,
            balance: wallet.balance + amount,
            description,
            reference,
            transactionId,
            createdAt: new Date(),
        };
        wallet.balance += amount;
        wallet.availableBalance = (wallet.availableBalance ?? 0) + amount;
        wallet.totalEarned += amount;
        wallet.transactions.unshift(tx);
        wallet.lastTransactionDate = new Date();
        await wallet.save();
        this.logger.log(`Wallet credited: ${userId} — ${amount} XAF`);
        return wallet;
    }
    async debitWallet(userId, amount, description, reference, opts = {}) {
        if (!(amount > 0))
            throw new common_1.BadRequestException('Invalid amount');
        const current = await this.getWallet(userId);
        const now = new Date();
        const filter = { _id: current._id, balance: { $gte: amount } };
        if (opts.availableOnly) {
            filter.$expr = { $gte: [{ $ifNull: ['$availableBalance', '$balance'] }, amount] };
        }
        const updated = await this.walletModel.findOneAndUpdate(filter, [
            {
                $set: {
                    balance: { $subtract: ['$balance', amount] },
                    availableBalance: { $max: [0, { $subtract: [{ $ifNull: ['$availableBalance', '$balance'] }, amount] }] },
                    lastTransactionDate: now,
                    transactions: {
                        $concatArrays: [
                            [{
                                    type: wallet_schema_1.WalletTransactionType.DEBIT,
                                    amount,
                                    balance: { $subtract: ['$balance', amount] },
                                    description: { $literal: description },
                                    reference: { $literal: reference ?? null },
                                    createdAt: now,
                                }],
                            { $ifNull: ['$transactions', []] },
                        ],
                    },
                },
            },
        ], { new: true });
        if (!updated)
            throw new common_1.BadRequestException('Insufficient balance');
        this.logger.log(`Wallet debited: ${userId} — ${amount} XAF`);
        return updated;
    }
    async holdFunds(userId, amount) {
        const wallet = await this.getOrCreateWallet(userId);
        await this.walletModel.updateOne({ _id: wallet._id }, { $inc: { pendingBalance: amount } });
        this.logger.log(`Wallet hold: ${userId} + ${amount} XAF`);
    }
    async dropHeldFunds(userId, amount) {
        if (!(amount > 0))
            return;
        const wallet = await this.getOrCreateWallet(userId);
        await this.walletModel.updateOne({ _id: wallet._id }, [
            { $set: { pendingBalance: { $max: [0, { $subtract: [{ $ifNull: ['$pendingBalance', 0] }, amount] }] } } },
        ]);
        this.logger.log(`Wallet hold dropped: ${userId} - ${amount} XAF`);
    }
    async releaseHeldFunds(userId, amount, description, reference) {
        if (!(amount > 0))
            throw new common_1.BadRequestException('Invalid amount');
        const wallet = await this.getOrCreateWallet(userId);
        const now = new Date();
        await this.walletModel.updateOne({ _id: wallet._id }, [
            {
                $set: {
                    pendingBalance: { $max: [0, { $subtract: [{ $ifNull: ['$pendingBalance', 0] }, amount] }] },
                    balance: { $add: ['$balance', amount] },
                    availableBalance: { $add: [{ $ifNull: ['$availableBalance', '$balance'] }, amount] },
                    totalEarned: { $add: [{ $ifNull: ['$totalEarned', 0] }, amount] },
                    lastTransactionDate: now,
                    transactions: {
                        $concatArrays: [
                            [{
                                    type: wallet_schema_1.WalletTransactionType.CREDIT,
                                    amount,
                                    balance: { $add: ['$balance', amount] },
                                    description: { $literal: description },
                                    reference: { $literal: reference ?? null },
                                    createdAt: now,
                                }],
                            { $ifNull: ['$transactions', []] },
                        ],
                    },
                },
            },
        ]);
        this.logger.log(`Wallet hold released: ${userId} — ${amount} XAF`);
    }
    async creditOnce(userId, amount, description, reference) {
        if (!(amount > 0))
            throw new common_1.BadRequestException('Invalid amount');
        const wallet = await this.getOrCreateWallet(userId);
        const now = new Date();
        const res = await this.walletModel.updateOne({ _id: wallet._id, 'transactions.reference': { $ne: reference } }, [
            {
                $set: {
                    balance: { $add: ['$balance', amount] },
                    availableBalance: { $add: [{ $ifNull: ['$availableBalance', '$balance'] }, amount] },
                    totalEarned: { $add: [{ $ifNull: ['$totalEarned', 0] }, amount] },
                    lastTransactionDate: now,
                    transactions: {
                        $concatArrays: [
                            [{
                                    type: wallet_schema_1.WalletTransactionType.CREDIT,
                                    amount,
                                    balance: { $add: ['$balance', amount] },
                                    description: { $literal: description },
                                    reference: { $literal: reference },
                                    createdAt: now,
                                }],
                            { $ifNull: ['$transactions', []] },
                        ],
                    },
                },
            },
        ]);
        if (res.modifiedCount)
            this.logger.log(`Wallet credited: ${userId} — ${amount} XAF (${reference})`);
        return res.modifiedCount > 0;
    }
    async addCommission(agentId, amount, propertyId, commissionType) {
        const commissionAmount = this.calculateCommission(amount, commissionType);
        return this.creditWallet(agentId, commissionAmount, `Commission from ${commissionType} — Property ${propertyId}`, `COMM-${Date.now()}`);
    }
    calculateCommission(amount, type) {
        const rates = {
            sale: this.COMMISSION_RATES.PROPERTY_SALE,
            rental: this.COMMISSION_RATES.PROPERTY_RENTAL,
            referral: this.COMMISSION_RATES.REFERRAL,
        };
        return Math.floor(amount * (rates[type] ?? 0));
    }
    async requestWithdrawal(userId, amount, withdrawalMethod, accountDetails, opts = {}) {
        const wallet = await this.getOrCreateWallet(userId);
        if (!(amount > 0) || amount < this.MIN_WITHDRAWAL) {
            throw new common_1.BadRequestException(`Minimum withdrawal amount is ${this.MIN_WITHDRAWAL} XAF`);
        }
        const available = wallet.availableBalance ?? wallet.balance;
        if (available < amount) {
            throw new common_1.BadRequestException('Insufficient balance');
        }
        const to = this.savedPayoutFor(wallet, withdrawalMethod);
        if (!to) {
            throw new common_1.BadRequestException({
                code: 'NO_PAYOUT_METHOD',
                message: withdrawalMethod === 'bank_transfer'
                    ? 'Add your bank account in Settings → Payments first.'
                    : 'Add your Mobile Money number in Settings → Payments first.',
            });
        }
        const typed = withdrawalMethod === 'bank_transfer' ? accountDetails.accountNumber : accountDetails.phoneNumber;
        const same = (a, b) => String(a ?? '').replace(/\D/g, '').replace(/^237/, '') === String(b ?? '').replace(/\D/g, '').replace(/^237/, '');
        const savedValue = withdrawalMethod === 'bank_transfer' ? to.details.accountNumber : to.details.phoneNumber;
        if (typed && !same(typed, savedValue)) {
            throw new common_1.BadRequestException({
                code: 'USE_SAVED_METHOD',
                message: 'Withdrawals only go to your saved payout method. Change it in Settings → Payments.',
            });
        }
        const changedAt = wallet.payoutMethodChangedAt ? new Date(wallet.payoutMethodChangedAt).getTime() : 0;
        const readyAt = changedAt + this.PAYOUT_METHOD_WAIT_MS;
        if (readyAt > Date.now()) {
            throw new common_1.BadRequestException({
                code: 'PAYOUT_METHOD_NEW',
                readyAt: new Date(readyAt).toISOString(),
                message: 'Your payout method changed less than 24 hours ago. For your safety, withdrawals to it open 24 hours after the change.',
            });
        }
        withdrawalMethod = to.method;
        accountDetails = { ...to.details };
        const reference = `${opts.auto ? 'AWD' : 'WD'}-${new mongoose_2.Types.ObjectId().toHexString()}`;
        await this.debitWallet(userId, amount, `Withdrawal via ${withdrawalMethod}`, reference, { availableOnly: true });
        const transaction = new this.transactionModel({
            userId: new mongoose_2.Types.ObjectId(userId),
            amount,
            currency: 'XAF',
            type: transaction_schema_1.TransactionType.WALLET_WITHDRAWAL,
            status: 'pending',
            paymentMethod: withdrawalMethod,
            description: `Withdrawal to ${withdrawalMethod}`,
            flutterwaveReference: reference,
            metadata: {
                destination: {
                    method: withdrawalMethod,
                    phoneNumber: accountDetails.phoneNumber,
                    accountNumber: accountDetails.accountNumber,
                    accountName: accountDetails.accountName,
                    bankCode: accountDetails.bankCode,
                },
                ...(opts.auto ? { auto: true } : {}),
            },
        });
        await transaction.save();
        await this.walletModel.updateOne({ _id: wallet._id }, { $inc: { totalWithdrawn: amount } });
        this.dispatchCamerPayPayout(amount, withdrawalMethod, accountDetails, reference, transaction._id).catch(async (err) => {
            this.logger.error(`Background CamerPay payout error (tx ${transaction._id}): ${err.message}`);
            try {
                await this.creditWallet(userId, amount, `Withdrawal failed — refunded (${reference})`, `${reference}-REFUND`);
                await this.walletModel.updateOne({ _id: wallet._id }, { $inc: { totalWithdrawn: -amount, totalEarned: -amount } });
            }
            catch (refundErr) {
                this.logger.error(`URGENT: could not refund failed withdrawal ${reference} for ${userId}: ${refundErr?.message}`);
            }
        });
        this.logger.log(`Withdrawal queued: ${userId} — ${amount} XAF via ${withdrawalMethod}`);
        return {
            message: 'Withdrawal request submitted successfully',
            amount,
            withdrawalMethod,
            estimatedTime: '24–72 hours',
            transaction,
        };
    }
    async dispatchCamerPayPayout(amount, withdrawalMethod, accountDetails, reference, transactionId) {
        try {
            const method = withdrawalMethod;
            const response = await this.camerPayService.initiatePayout({
                amount,
                method,
                phoneNumber: accountDetails.phoneNumber,
                accountNumber: accountDetails.accountNumber,
                accountName: accountDetails.accountName,
                bankCode: accountDetails.bankCode,
                reference,
                narration: 'HoroHouse withdrawal',
            });
            if (!response?.success) {
                await this.transactionModel.findByIdAndUpdate(transactionId, {
                    $set: {
                        paymentProviderResponse: response?._raw ?? response ?? null,
                        'metadata.manualPayoutNeeded': true,
                    },
                });
                const to = withdrawalMethod === 'bank_transfer'
                    ? `bank account ${accountDetails.accountNumber ?? '?'} (${accountDetails.accountName ?? ''})`
                    : `${withdrawalMethod} ${accountDetails.phoneNumber ?? '?'}`;
                await this.notificationsService
                    .notifyAdmins({
                    title: 'Withdrawal to send by hand',
                    message: `${amount.toLocaleString('fr-FR')} XAF to ${to}, reference ${reference}. Automatic payouts aren't connected yet: send it, then mark transaction ${String(transactionId)} as paid.`,
                    metadata: { transactionId: String(transactionId), reference, amount, withdrawalMethod },
                })
                    .catch((e) => this.logger.error(`Could not alert admins about withdrawal ${reference}: ${e?.message}`));
                this.logger.warn(`Withdrawal ${reference} waits for a manual payout`);
                return;
            }
            this.logger.log(`CamerPay payout accepted: ${reference}`);
            await this.transactionModel.findByIdAndUpdate(transactionId, {
                status: 'success',
                paymentProviderResponse: response._raw,
                completedAt: new Date(),
            });
        }
        catch (error) {
            this.logger.error(`CamerPay payout failed (tx ${transactionId}): ${error.message}`);
            await this.transactionModel.findByIdAndUpdate(transactionId, {
                status: 'failed',
                paymentProviderResponse: { error: error.message },
            });
            throw error;
        }
    }
    async adminListWithdrawals(status = 'pending', limit = 100) {
        const rows = await this.transactionModel
            .find({ type: transaction_schema_1.TransactionType.WALLET_WITHDRAWAL, status })
            .sort({ createdAt: status === 'pending' ? 1 : -1 })
            .limit(Math.min(Math.max(limit, 1), 200))
            .lean();
        const ids = [...new Set(rows.map((r) => String(r.userId ?? '')).filter((id) => mongoose_2.Types.ObjectId.isValid(id)))].map((id) => new mongoose_2.Types.ObjectId(id));
        let users = [];
        try {
            users = await this.transactionModel.db
                .model('User')
                .find({ _id: { $in: ids } })
                .select('name firstName lastName email phoneNumber profilePicture')
                .lean();
        }
        catch (e) {
            this.logger.warn(`adminListWithdrawals: could not read users: ${e?.message}`);
        }
        const wallets = await this.walletModel
            .find({ userId: { $in: ids } })
            .select('userId mobileMoneyNumber mobileMoneyProvider bankAccountNumber bankAccountName bankName')
            .lean();
        const userOf = new Map(users.map((u) => [String(u._id), u]));
        const walletOf = new Map(wallets.map((w) => [String(w.userId), w]));
        return rows.map((r) => {
            const uid = String(r.userId ?? '');
            const u = userOf.get(uid);
            const w = walletOf.get(uid) ?? {};
            const d = r.metadata?.destination;
            const method = d?.method ?? r.paymentMethod;
            const bank = method === 'bank_transfer';
            const savedPhone = bank ? undefined : w.mobileMoneyNumber;
            const savedAccount = bank ? w.bankAccountNumber : undefined;
            const name = u?.name || [u?.firstName, u?.lastName].filter(Boolean).join(' ') || undefined;
            return {
                id: String(r._id),
                reference: r.flutterwaveReference,
                amount: r.amount,
                currency: r.currency ?? 'XAF',
                status: r.status,
                createdAt: r.createdAt,
                completedAt: r.completedAt,
                auto: !!r.metadata?.auto,
                host: {
                    id: uid,
                    name,
                    email: u?.email,
                    phoneNumber: u?.phoneNumber,
                    photo: u?.profilePicture,
                    missing: !u,
                },
                destination: {
                    method,
                    phoneNumber: d?.phoneNumber ?? savedPhone,
                    accountNumber: d?.accountNumber ?? savedAccount,
                    accountName: d?.accountName ?? (bank ? w.bankAccountName : undefined),
                    bankName: bank ? w.bankName : undefined,
                    saved: !d && !!(savedPhone || savedAccount),
                },
                manual: r.metadata?.manual,
            };
        });
    }
    async adminMarkWithdrawalSent(transactionId, adminId, providerReference, note) {
        if (!mongoose_2.Types.ObjectId.isValid(transactionId))
            throw new common_1.NotFoundException('Withdrawal not found');
        const now = new Date();
        const tx = await this.transactionModel.findOneAndUpdate({ _id: transactionId, type: transaction_schema_1.TransactionType.WALLET_WITHDRAWAL, status: 'pending' }, {
            $set: {
                status: 'success',
                completedAt: now,
                'metadata.manualPayoutNeeded': false,
                'metadata.manual': {
                    action: 'sent',
                    by: adminId,
                    at: now,
                    providerReference: providerReference?.trim() || undefined,
                    note: note?.trim() || undefined,
                },
            },
        }, { new: true });
        if (!tx)
            throw new common_1.BadRequestException('This withdrawal is not waiting any more (already sent or given back).');
        const amount = Math.round(tx.amount).toLocaleString('fr-FR');
        await this.notificationsService
            .create({
            userId: String(tx.userId),
            type: notification_schema_1.NotificationType.SYSTEM,
            title: 'Your withdrawal was sent',
            message: `${amount} XAF is on its way to your account.`,
            link: '/host/withdraw',
            metadata: { transactionId: String(tx._id), amount: tx.amount },
        }, { title: 'Votre retrait a été envoyé', message: `${amount} XAF est en route vers votre compte.` })
            .catch((e) => this.logger.warn(`Withdrawal sent notice failed for ${String(tx._id)}: ${e?.message}`));
        this.logger.log(`Withdrawal ${tx.flutterwaveReference} marked sent by ${adminId}`);
        return { id: String(tx._id), status: tx.status };
    }
    async adminRefundWithdrawal(transactionId, adminId, reason) {
        if (!mongoose_2.Types.ObjectId.isValid(transactionId))
            throw new common_1.NotFoundException('Withdrawal not found');
        const now = new Date();
        const tx = await this.transactionModel.findOneAndUpdate({ _id: transactionId, type: transaction_schema_1.TransactionType.WALLET_WITHDRAWAL, status: 'pending' }, {
            $set: {
                status: 'failed',
                'metadata.manualPayoutNeeded': false,
                'metadata.manual': { action: 'given_back', by: adminId, at: now, note: reason?.trim() || undefined },
            },
        }, { new: true });
        if (!tx)
            throw new common_1.BadRequestException('This withdrawal is not waiting any more (already sent or given back).');
        const userId = String(tx.userId);
        try {
            await this.creditWallet(userId, tx.amount, `Withdrawal not sent — back in your balance (${tx.flutterwaveReference})`, `${tx.flutterwaveReference}-REFUND`);
            await this.walletModel.updateOne({ userId: new mongoose_2.Types.ObjectId(userId) }, { $inc: { totalWithdrawn: -tx.amount, totalEarned: -tx.amount } });
        }
        catch (err) {
            await this.transactionModel.updateOne({ _id: tx._id, status: 'failed' }, { $set: { status: 'pending', 'metadata.manualPayoutNeeded': true }, $unset: { 'metadata.manual': 1 } });
            throw err;
        }
        const amount = Math.round(tx.amount).toLocaleString('fr-FR');
        const why = reason?.trim() ? ` ${reason.trim()}` : '';
        await this.notificationsService
            .create({
            userId,
            type: notification_schema_1.NotificationType.SYSTEM,
            title: 'Your withdrawal could not be sent',
            message: `${amount} XAF is back in your balance.${why} Check your payout details and try again.`,
            link: '/settings/payments',
            metadata: { transactionId: String(tx._id), amount: tx.amount },
        }, {
            title: 'Votre retrait n’a pas pu être envoyé',
            message: `${amount} XAF est de nouveau dans votre solde.${why} Vérifiez vos informations de versement et réessayez.`,
        })
            .catch((e) => this.logger.warn(`Withdrawal give-back notice failed for ${String(tx._id)}: ${e?.message}`));
        this.logger.log(`Withdrawal ${tx.flutterwaveReference} given back to the host by ${adminId}`);
        return { id: String(tx._id), status: tx.status };
    }
    async updateBankAccount(userId, bankDetails) {
        const wallet = await this.getOrCreateWallet(userId);
        const changed = !!wallet.bankAccountNumber && wallet.bankAccountNumber !== bankDetails.accountNumber;
        const added = !wallet.bankAccountNumber;
        wallet.bankAccountName = bankDetails.accountName;
        wallet.bankAccountNumber = bankDetails.accountNumber;
        wallet.bankName = bankDetails.bankName;
        wallet.bankCode = bankDetails.bankCode;
        if (changed || added)
            wallet.payoutMethodChangedAt = new Date();
        await wallet.save();
        if (changed || added)
            this.tellPayoutMethodChanged(userId, `•••• ${String(bankDetails.accountNumber).slice(-4)}`);
        this.logger.log(`Bank account updated for user: ${userId}`);
        return wallet;
    }
    async updateMobileMoneyAccount(userId, mobileMoneyDetails) {
        const wallet = await this.getOrCreateWallet(userId);
        const digits = (v) => String(v ?? '').replace(/\D/g, '').replace(/^237/, '');
        const changed = digits(wallet.mobileMoneyNumber) !== digits(mobileMoneyDetails.phoneNumber);
        wallet.mobileMoneyNumber = mobileMoneyDetails.phoneNumber;
        wallet.mobileMoneyProvider = mobileMoneyDetails.provider;
        if (changed)
            wallet.payoutMethodChangedAt = new Date();
        await wallet.save();
        if (changed)
            this.tellPayoutMethodChanged(userId, `•••• ${digits(mobileMoneyDetails.phoneNumber).slice(-4)}`);
        this.logger.log(`Mobile Money account updated for user: ${userId}`);
        return wallet;
    }
    tellPayoutMethodChanged(userId, masked) {
        this.notificationsService
            .create({
            userId,
            type: notification_schema_1.NotificationType.SYSTEM,
            title: 'Payout method changed',
            message: `Your earnings will now go to ${masked}. Withdrawals to it open in 24 hours. If this wasn't you, change your password and contact support now.`,
            link: '/settings/payments',
        }, {
            title: 'Moyen de versement modifié',
            message: `Vos revenus iront désormais vers ${masked}. Les retraits vers ce compte ouvrent dans 24 heures. Si ce n'est pas vous, changez votre mot de passe et contactez le support immédiatement.`,
        })
            .catch((e) => this.logger.warn(`Payout method notice failed for ${userId}: ${e?.message}`));
    }
    async enableAutoWithdrawal(userId, threshold) {
        const wallet = await this.getOrCreateWallet(userId);
        if (threshold < this.MIN_WITHDRAWAL) {
            throw new common_1.BadRequestException(`Threshold must be at least ${this.MIN_WITHDRAWAL} XAF`);
        }
        wallet.autoWithdrawal = true;
        wallet.autoWithdrawalThreshold = threshold;
        await wallet.save();
        this.logger.log(`Auto-withdrawal enabled for user: ${userId}`);
        void this.autoWithdrawIfDue(userId).catch((e) => this.logger.warn(`Auto-withdrawal check failed for ${userId}: ${e?.message}`));
        return wallet;
    }
    async disableAutoWithdrawal(userId) {
        const wallet = await this.getOrCreateWallet(userId);
        wallet.autoWithdrawal = false;
        await wallet.save();
        this.logger.log(`Auto-withdrawal disabled for user: ${userId}`);
        return wallet;
    }
    savedPayoutOf(wallet) {
        const local = (0, momo_util_1.normalizeCmPhone)(wallet?.mobileMoneyNumber);
        if (local) {
            const provider = String(wallet.mobileMoneyProvider ?? '').toUpperCase();
            const method = provider === 'MTN' ? 'mtn_momo' : provider === 'ORANGE' ? 'orange_money' : (0, momo_util_1.detectOperator)(local);
            if (method)
                return { method, details: { phoneNumber: local } };
        }
        if (wallet?.bankAccountNumber) {
            return { method: 'bank_transfer', details: { accountNumber: wallet.bankAccountNumber, accountName: wallet.bankAccountName } };
        }
        return null;
    }
    savedPayoutFor(wallet, method) {
        const to = this.savedPayoutOf(method === 'bank_transfer' ? { ...wallet, mobileMoneyNumber: undefined } : { ...wallet, bankAccountNumber: undefined });
        return to;
    }
    async autoWithdrawIfDue(userId) {
        const wallet = await this.walletModel.findOne({ userId: new mongoose_2.Types.ObjectId(userId) }).lean();
        if (!wallet?.autoWithdrawal)
            return false;
        const threshold = Math.max(Number(wallet.autoWithdrawalThreshold) || 0, this.MIN_WITHDRAWAL);
        const available = Math.floor(Number(wallet.availableBalance ?? wallet.balance) || 0);
        if (available < threshold)
            return false;
        const waiting = await this.transactionModel.exists({
            userId: new mongoose_2.Types.ObjectId(userId),
            type: transaction_schema_1.TransactionType.WALLET_WITHDRAWAL,
            status: 'pending',
            'metadata.auto': true,
        });
        if (waiting)
            return false;
        if (wallet.payoutMethodChangedAt && Date.now() - new Date(wallet.payoutMethodChangedAt).getTime() < this.PAYOUT_METHOD_WAIT_MS) {
            return false;
        }
        const to = this.savedPayoutOf(wallet);
        if (!to) {
            const lastAsked = wallet.autoWithdrawalNeedsMethodAt ? new Date(wallet.autoWithdrawalNeedsMethodAt).getTime() : 0;
            if (Date.now() - lastAsked > 20 * 3_600_000) {
                await this.walletModel.updateOne({ _id: wallet._id }, { $set: { autoWithdrawalNeedsMethodAt: new Date() } });
                await this.notificationsService
                    .create({
                    userId,
                    type: notification_schema_1.NotificationType.SYSTEM,
                    title: 'Add a payout method',
                    message: 'Automatic withdrawal is on, but there is no Mobile Money number or bank account to send your earnings to.',
                    link: '/settings/payments',
                }, {
                    title: 'Ajoutez un moyen de versement',
                    message: 'Le retrait automatique est activé, mais aucun numéro Mobile Money ni compte bancaire n’est enregistré pour recevoir vos revenus.',
                })
                    .catch((e) => this.logger.warn(`Auto-withdrawal notice failed for ${userId}: ${e?.message}`));
            }
            return false;
        }
        try {
            await this.requestWithdrawal(userId, available, to.method, to.details, { auto: true });
        }
        catch (err) {
            this.logger.warn(`Auto-withdrawal skipped for ${userId}: ${err?.message}`);
            return false;
        }
        this.logger.log(`Auto-withdrawal requested for ${userId}: ${available} XAF via ${to.method}`);
        await this.notificationsService
            .create({
            userId,
            type: notification_schema_1.NotificationType.SYSTEM,
            title: 'Automatic withdrawal requested',
            message: `${available.toLocaleString('fr-FR')} XAF reached your threshold and is being sent to your payout method.`,
            link: '/host/withdraw',
            metadata: { amount: available, auto: true },
        }, {
            title: 'Retrait automatique demandé',
            message: `${available.toLocaleString('fr-FR')} XAF ont atteint votre seuil et sont envoyés vers votre moyen de versement.`,
        })
            .catch((e) => this.logger.warn(`Auto-withdrawal notice failed for ${userId}: ${e?.message}`));
        return true;
    }
    async runAutoWithdrawals() {
        const due = await this.walletModel
            .find({
            autoWithdrawal: true,
            $expr: {
                $gte: [
                    { $ifNull: ['$availableBalance', '$balance'] },
                    { $max: [{ $ifNull: ['$autoWithdrawalThreshold', 0] }, this.MIN_WITHDRAWAL] },
                ],
            },
        })
            .select('userId')
            .limit(500)
            .lean();
        let requested = 0;
        for (const w of due) {
            try {
                if (await this.autoWithdrawIfDue(String(w.userId)))
                    requested++;
            }
            catch (e) {
                this.logger.error(`Auto-withdrawal failed for ${String(w.userId)}: ${e?.message}`);
            }
        }
        if (due.length)
            this.logger.log(`Auto-withdrawals: ${requested} requested of ${due.length} due`);
    }
    async getTransactions(userId, limit = 50, from, to) {
        const wallet = await this.getOrCreateWallet(userId);
        if (!from && !to)
            return wallet.transactions.slice(0, limit);
        const fromMs = from ? from.getTime() : -Infinity;
        const toMs = to ? to.getTime() : Infinity;
        return wallet.transactions
            .filter((t) => {
            const at = new Date(t.createdAt).getTime();
            return at >= fromMs && at < toMs;
        })
            .slice(0, limit);
    }
    async getWalletStats(userId) {
        const wallet = await this.getOrCreateWallet(userId);
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const thisMonthEarnings = wallet.transactions
            .filter(t => t.type === wallet_schema_1.WalletTransactionType.CREDIT && new Date(t.createdAt) >= startOfMonth)
            .reduce((sum, t) => sum + t.amount, 0);
        return {
            balance: wallet.balance,
            availableBalance: wallet.availableBalance ?? wallet.balance,
            pendingBalance: wallet.pendingBalance,
            totalEarned: wallet.totalEarned,
            totalWithdrawn: wallet.totalWithdrawn ?? 0,
            thisMonthEarnings,
            transactionCount: wallet.transactions.length,
            lastTransactionDate: wallet.lastTransactionDate,
            autoWithdrawal: wallet.autoWithdrawal,
            autoWithdrawalThreshold: wallet.autoWithdrawalThreshold,
            bankAccountName: wallet.bankAccountName,
            bankAccountNumber: wallet.bankAccountNumber,
            bankName: wallet.bankName,
            bankCode: wallet.bankCode,
            mobileMoneyNumber: wallet.mobileMoneyNumber,
            mobileMoneyProvider: wallet.mobileMoneyProvider,
            payoutMethodChangedAt: wallet.payoutMethodChangedAt,
            currency: 'XAF',
        };
    }
};
exports.WalletService = WalletService;
__decorate([
    (0, schedule_1.Cron)('0 9 * * *', { timeZone: 'Africa/Douala' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], WalletService.prototype, "runAutoWithdrawals", null);
exports.WalletService = WalletService = WalletService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, mongoose_1.InjectModel)(wallet_schema_1.Wallet.name)),
    __param(1, (0, mongoose_1.InjectModel)(transaction_schema_1.Transaction.name)),
    __metadata("design:paramtypes", [typeof (_a = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _a : Object, typeof (_b = typeof mongoose_2.Model !== "undefined" && mongoose_2.Model) === "function" ? _b : Object, camerpay_service_1.CamerPayService,
        notifications_service_1.NotificationsService])
], WalletService);
//# sourceMappingURL=wallet.service.js.map