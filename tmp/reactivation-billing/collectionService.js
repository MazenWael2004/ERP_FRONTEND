import AppError from "../../errors/AppError.js";
import CollectionRepository from "./collectionRepository.js";
import CustomerRepository from "../customers/customerRepository.js";
import db, { sql } from "../../config/db.js";
import { allocateMonthPayments, derivePaymentState } from "./collectionAllocation.js";
import { allocateAdditionalServicePayments } from "./additionalServicePaymentAllocation.js";
import InvoiceService from "../invoices/invoiceService.js";

function normalizeCollectionReason(value, fallback) {
  const reason = typeof value === "string" ? value.trim() : "";
  const normalized = reason || fallback;

  if (normalized.length > 500) {
    throw new AppError("collectionReason must not exceed 500 characters.", 400);
  }

  return normalized;
}

function cairoToday() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.filter(({ type }) => type !== 'literal').map(({ type, value }) => [type, value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function requireTodayCollectionDate(value, field) {
  if (value !== cairoToday()) {
    throw new AppError(`${field} must be today's Cairo date.`, 400, 'COLLECTION_DATE_MUST_BE_TODAY');
  }
}

class CollectionService {

  async getSubscriptionDues(filters = {}) {
    const search = String(filters.search || '').trim().toLocaleLowerCase('ar-EG');
    const contracts = await CustomerRepository.getAllApprovedSubscriptionContracts();

    return contracts
      .filter((contract) => {
        if (!search) return true;
        return [
          contract.id,
          contract.customer_code,
          contract.customer_name_ar,
          contract.customer_name_en,
          contract.zone_name_ar,
          contract.zone_name_en,
          contract.representative_name_ar,
          contract.representative_name_en,
        ].some((value) => String(value || '').toLocaleLowerCase('ar-EG').includes(search));
      })
      .map((contract) => {
        const monthlyAmount = Number(contract.subscription_price || 0);
        return {
          contractId: contract.id,
          customerCode: contract.customer_code || String(contract.id),
          customerName: contract.customer_name_ar || contract.customer_name_en || '—',
          zoneId: contract.zone_id,
          zoneName: contract.zone_name_ar || contract.zone_name_en || '—',
          representativeName: contract.representative_name_ar || contract.representative_name_en || '—',
          monthlyAmount,
          nextDueDate: contract.next_subscription_due_date,
          lastPaidMonth: contract.last_paid_month,
        };
      });
  }

  async getSubscriptionMonthBalances(contractId) {
    const parsedContractId = Number(contractId);
    if (!Number.isInteger(parsedContractId) || parsedContractId <= 0) {
      throw new AppError("contractId must be a positive integer.", 400);
    }

    const balances = await CollectionRepository.getSubscriptionMonthBalances(parsedContractId);
    return balances.map((row) => {
      const invoicedAmount = Number(row.invoice_amount || 0);
      const paidAmount = Number(row.paid_amount || 0);
      return {
        month: new Date(row.billing_month).toISOString().slice(0, 7),
        invoicedAmount,
        paidAmount,
        outstandingAmount: Math.max(0, Number((invoicedAmount - paidAmount).toFixed(2))),
        fullyPaid: paidAmount >= invoicedAmount && invoicedAmount > 0,
      };
    });
  }

  async searchOutstandingJoiningFees(search) {
    const normalizedSearch = String(search || "").trim();
    if (!normalizedSearch) {
      throw new AppError("A contract ID is required.", 400, "JOINING_FEE_SEARCH_REQUIRED");
    }
    if (!/^\d+$/.test(normalizedSearch)) {
      throw new AppError("Search must be an exact contract ID.", 400, "INVALID_JOINING_FEE_SEARCH");
    }
    return CollectionRepository.searchOutstandingJoiningFeeContracts(normalizedSearch);
  }

  async createAdditionalServiceSplitCollection(data, userId) {
    const {
      contractId,
      representativeId,
      collectedAt,
      collectionReason,
      notes,
      serviceRequestId,
      payments,
    } = data;
    const parsedContractId = Number(contractId);
    const parsedServiceRequestId = Number(serviceRequestId);
    const normalizedCollectionReason = normalizeCollectionReason(collectionReason, "تحصيل خدمات إضافية");

    if (!Number.isInteger(parsedContractId) || parsedContractId <= 0) {
      throw new AppError("contractId must be a positive integer.", 400);
    }
    if (!Number.isInteger(parsedServiceRequestId) || parsedServiceRequestId <= 0) {
      throw new AppError("serviceRequestId must be a positive integer.", 400);
    }
    if (typeof collectedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(collectedAt)) {
      throw new AppError("collectedAt must use YYYY-MM-DD.", 400);
    }
    requireTodayCollectionDate(collectedAt, 'collectedAt');
    if (!Array.isArray(payments) || payments.length === 0) {
      throw new AppError("At least one payment entry is required.", 400, "PAYMENTS_REQUIRED");
    }

    const normalizedPayments = payments.map((payment) => ({
      amount: Number(payment?.amount),
      paymentMethodId: Number(payment?.paymentMethodId),
      paymentDetails: payment?.paymentDetails && typeof payment.paymentDetails === "object"
        ? payment.paymentDetails
        : {},
    }));
    if (normalizedPayments.some((payment) =>
      !Number.isFinite(payment.amount) || payment.amount <= 0 ||
      !Number.isInteger(payment.paymentMethodId) || payment.paymentMethodId <= 0
    )) {
      throw new AppError("Each payment entry requires a positive amount and payment method.", 400, "INVALID_PAYMENT_ENTRY");
    }
    if (normalizedPayments.some((payment) => !/^\d+$/.test(String(payment.paymentDetails.receiptNumber ?? '').trim()))) {
      throw new AppError("Each payment entry requires a numeric receipt number.", 400, "INVALID_RECEIPT_NUMBER");
    }

    const pool = await db;
    const transaction = new sql.Transaction(pool);

    try {
      await transaction.begin();

      const outstandingLines = await CollectionRepository.getAdditionalServiceRequestOutstandingLines(
        transaction,
        parsedServiceRequestId,
        parsedContractId,
      );
      if (!outstandingLines.length) {
        throw new AppError("No outstanding additional-service balance was found for this request.", 400);
      }

      let plannedPayments;
      try {
        plannedPayments = allocateAdditionalServicePayments(
          normalizedPayments,
          outstandingLines,
          parsedServiceRequestId,
        );
      } catch (error) {
        throw new AppError(error.message, 400, "ADDITIONAL_SERVICE_FULL_PAYMENT_REQUIRED");
      }

      const collections = [];
      for (const payment of plannedPayments) {
        const receiptNumber = String(payment.paymentDetails.receiptNumber).trim();
        const collectionId = await CollectionRepository.createCollection(transaction, {
          contractId: parsedContractId,
          receiptNumber,
          representativeId,
          paymentMethodId: payment.paymentMethodId,
          amount: payment.amount,
          collectedAt,
          collectionReason: normalizedCollectionReason,
          notes: notes || null,
          paymentDetails: payment.paymentDetails,
          createdBy: userId,
        });

        const lines = [];
        for (const allocation of payment.allocations) {
          const collectionLineId = await CollectionRepository.createCollectionLine(transaction, {
            collectionId,
            invoiceLineId: allocation.invoiceLineId,
            amountPaid: allocation.amountPaid,
            notes: allocation.notes,
            createdBy: userId,
          });
          lines.push({
            id: collectionLineId,
            invoiceLineId: allocation.invoiceLineId,
            amountPaid: allocation.amountPaid,
          });
        }

        collections.push({
          collectionId,
          receiptNumber,
          paymentMethodId: payment.paymentMethodId,
          amount: payment.amount,
          lines,
        });
      }

      await transaction.commit();

      return {
        contractId: parsedContractId,
        serviceRequestId: parsedServiceRequestId,
        amount: collections.reduce((total, collection) => total + collection.amount, 0),
        collectedAt,
        collectionReason: normalizedCollectionReason,
        collections,
      };
    } catch (error) {
      try {
        await transaction.rollback();
      } catch {}
      throw error;
    }
  }

  async createJoiningFeeSplitCollection(data, userId) {
    const { contractId, representativeId, collectedAt, collectionReason, notes, payments } = data;
    const parsedContractId = Number(contractId);
    const parsedRepresentativeId = Number(representativeId);
    const normalizedCollectionReason = normalizeCollectionReason(collectionReason, "تحصيل الرصيد المتبقي للعقد");

    if (!Number.isInteger(parsedContractId) || parsedContractId <= 0) {
      throw new AppError("contractId must be a positive integer.", 400);
    }
    if (!Number.isInteger(parsedRepresentativeId) || parsedRepresentativeId <= 0) {
      throw new AppError("A valid collection representative is required.", 400);
    }
    if (typeof collectedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(collectedAt)) {
      throw new AppError("collectedAt must use YYYY-MM-DD.", 400);
    }
    if (!Array.isArray(payments) || payments.length === 0) {
      throw new AppError("At least one payment entry is required.", 400, "PAYMENTS_REQUIRED");
    }

    const normalizedPayments = payments.map((payment) => ({
      amount: Number(payment?.amount),
      paymentMethodId: Number(payment?.paymentMethodId),
      paymentDetails: payment?.paymentDetails && typeof payment.paymentDetails === "object" ? payment.paymentDetails : {},
    }));
    if (normalizedPayments.some((payment) => !Number.isFinite(payment.amount) || payment.amount <= 0 || !Number.isInteger(payment.paymentMethodId) || payment.paymentMethodId <= 0)) {
      throw new AppError("Each payment entry requires a positive amount and payment method.", 400, "INVALID_PAYMENT_ENTRY");
    }
    if (normalizedPayments.some((payment) => !/^\d+$/.test(String(payment.paymentDetails.receiptNumber ?? '').trim()))) {
      throw new AppError("Each payment entry requires a numeric receipt number.", 400, "INVALID_RECEIPT_NUMBER");
    }

    const transaction = new sql.Transaction(await db);
    try {
      await transaction.begin();
      const approvedContract = await CollectionRepository.getApprovedContractForJoiningFeeCollection(
        transaction,
        parsedContractId,
      );
      if (!approvedContract) {
        throw new AppError(
          "The contract must be approved before collecting its remaining balance.",
          409,
          "CONTRACT_NOT_APPROVED",
        );
      }
      const outstandingLines = await CollectionRepository.getJoiningFeeOutstandingLines(transaction, parsedContractId);
      if (!outstandingLines.length) {
        throw new AppError("No outstanding contract balance was found for this contract.", 400);
      }

      let plannedPayments;
      try {
        plannedPayments = allocateAdditionalServicePayments(normalizedPayments, outstandingLines, parsedContractId, {
          balanceLabel: "Contract",
          allocationNote: `تحصيل الرصيد المتبقي للعقد — عقد #${parsedContractId}`,
        });
      } catch (error) {
        throw new AppError(error.message, 400, "JOINING_FEE_FULL_PAYMENT_REQUIRED");
      }

      const collections = [];
      for (const payment of plannedPayments) {
        const receiptNumber = String(payment.paymentDetails.receiptNumber).trim();
        const collectionId = await CollectionRepository.createCollection(transaction, {
          contractId: parsedContractId,
          receiptNumber,
          representativeId: parsedRepresentativeId,
          paymentMethodId: payment.paymentMethodId,
          amount: payment.amount,
          collectedAt,
          collectionReason: normalizedCollectionReason,
          notes: notes || null,
          paymentDetails: payment.paymentDetails,
          createdBy: userId,
        });
        const lines = [];
        for (const allocation of payment.allocations) {
          const collectionLineId = await CollectionRepository.createCollectionLine(transaction, {
            collectionId,
            invoiceLineId: allocation.invoiceLineId,
            amountPaid: allocation.amountPaid,
            notes: allocation.notes,
            createdBy: userId,
          });
          lines.push({ id: collectionLineId, invoiceLineId: allocation.invoiceLineId, amountPaid: allocation.amountPaid });
        }
        collections.push({ collectionId, receiptNumber, paymentMethodId: payment.paymentMethodId, amount: payment.amount, lines });
      }
      await transaction.commit();
      return { contractId: parsedContractId, amount: collections.reduce((total, collection) => total + collection.amount, 0), collectedAt, collectionReason: normalizedCollectionReason, collections };
    } catch (error) {
      try { await transaction.rollback(); } catch {}
      throw error;
    }
  }

  async paySelectedMonths(data, userId, existingTransaction = null) {
    const { contractId, collectionDate, receiptNumber, paymentMethodId, amount, selectedMonths, monthPayments, collectionReason, notes, paymentDetails } = data;
    const parsedContractId = Number(contractId);
    const parsedPaymentMethodId = Number(paymentMethodId);
    const parsedAmount = Number(amount);
    const normalizedCollectionReason = normalizeCollectionReason(collectionReason, "تحصيل اشتراكات");

    if (!Number.isInteger(parsedContractId) || parsedContractId <= 0) {
      throw new AppError("contractId must be a positive integer.", 400);
    }
    if (!Number.isInteger(parsedPaymentMethodId) || parsedPaymentMethodId <= 0) {
      throw new AppError("paymentMethodId must be a positive integer.", 400);
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      throw new AppError("amount must be greater than zero.", 400);
    }
    if (typeof receiptNumber !== "string" || !receiptNumber.trim()) {
      throw new AppError("receiptNumber is required.", 400);
    }
    if (typeof collectionDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(collectionDate)) {
      throw new AppError("collectionDate must use YYYY-MM-DD.", 400);
    }
    requireTodayCollectionDate(collectionDate, 'collectionDate');
    if (!Array.isArray(selectedMonths) || selectedMonths.length === 0) {
      throw new AppError("selectedMonths must contain at least one YYYY-MM value.", 400);
    }

    const normalizedMonths = [...new Set(selectedMonths)].sort();
    if (normalizedMonths.length !== selectedMonths.length || normalizedMonths.some((month) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) {
      throw new AppError("selectedMonths must contain unique YYYY-MM values.", 400);
    }

    if (!Array.isArray(monthPayments) || monthPayments.length !== normalizedMonths.length) {
      throw new AppError("monthPayments must provide one amount for every selected month.", 400);
    }
    const rawMonthPayments = monthPayments.map((payment) => ({
      month: payment?.month,
      amount: Number(payment?.amount),
    }));
    if (rawMonthPayments.some((payment) =>
      typeof payment.month !== "string" ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(payment.month) ||
      !Number.isFinite(payment.amount) ||
      payment.amount <= 0
    )) {
      throw new AppError("monthPayments must contain one positive amount for each selected month.", 400);
    }
    const normalizedMonthPayments = rawMonthPayments.sort((left, right) => left.month.localeCompare(right.month));
    if (
      new Set(normalizedMonthPayments.map((payment) => payment.month)).size !== normalizedMonthPayments.length ||
      normalizedMonthPayments.some((payment, index) => payment.month !== normalizedMonths[index])
    ) {
      throw new AppError("monthPayments must contain one positive amount for each selected month.", 400);
    }
    const monthPaymentTotal = normalizedMonthPayments.reduce((total, payment) => total + Math.round(payment.amount * 100), 0);
    if (monthPaymentTotal !== Math.round(parsedAmount * 100)) {
      throw new AppError("amount must equal the total of monthPayments.", 400);
    }

    const pool = await db;
    const transaction = existingTransaction || new sql.Transaction(pool);

    try {
      if (!existingTransaction) await transaction.begin();

      const contract = await CollectionRepository.getContractForAutoAllocation(transaction, parsedContractId);
      if (!contract) {
        throw new AppError("Contract not found.", 404);
      }
      if (!Number.isFinite(Number(contract.subscription_price)) || Number(contract.subscription_price) <= 0) {
        throw new AppError("Contract subscription price must be greater than zero.", 400, "INVALID_CONTRACT_SUBSCRIPTION_PRICE");
      }

      let balances = await CollectionRepository.getInvoiceLineBalancesForMonths(
        transaction,
        parsedContractId,
        normalizedMonths
      );
      const toBillingMonth = (value) => new Date(value).toISOString().slice(0, 7);
      const existingPeriodMonths = new Set(
        balances.map((line) => toBillingMonth(line.billing_month))
      );
      const missingPeriodMonths = normalizedMonths.filter(
        (month) => !existingPeriodMonths.has(month)
      );

      for (const billingMonth of missingPeriodMonths) {
        await CollectionRepository.createSubscriptionPeriodForMonth(transaction, {
          contractId: parsedContractId,
          billingMonth,
          subscriptionPrice: contract.subscription_price,
          createdBy: userId,
        });
      }

      if (missingPeriodMonths.length) {
        balances = await CollectionRepository.getInvoiceLineBalancesForMonths(
          transaction,
          parsedContractId,
          normalizedMonths
        );
      }

      const missingInvoicePeriodIds = [
        ...new Set(
          balances
            .filter((line) => !line.invoice_line_id)
            .map((line) => line.subscription_period_id)
        ),
      ];

      const generatedInvoiceLines = new Map();
      for (const periodId of missingInvoicePeriodIds) {
        const invoice = await InvoiceService.generateInvoiceFromPeriod(
          transaction,
          periodId,
          userId
        );
        generatedInvoiceLines.set(periodId, invoice);
      }

      if (missingInvoicePeriodIds.length) {
        balances = balances.map((line) => {
          if (line.invoice_line_id) return line;

          const generatedInvoice = generatedInvoiceLines.get(
            line.subscription_period_id
          );
          if (!generatedInvoice?.invoiceLineId) return line;

          return {
            ...line,
            invoice_line_id: generatedInvoice.invoiceLineId,
            line_total: generatedInvoice.totalAmount,
            paid_amount: 0,
          };
        });
      }

      const monthsWithPeriods = new Set(
        balances.map((line) => toBillingMonth(line.billing_month))
      );
      const missingMonths = normalizedMonths.filter((month) => !monthsWithPeriods.has(month));
      if (missingMonths.length) {
        throw new AppError(`No subscription period exists for: ${missingMonths.join(", ")}.`, 400, "SUBSCRIPTION_PERIOD_MISSING");
      }

      if (balances.some((line) => !line.invoice_line_id)) {
        throw new AppError("Unable to generate invoice lines for the selected months.", 400, "SUBSCRIPTION_INVOICE_MISSING");
      }

      const lines = balances
        .filter((line) => line.invoice_line_id)
        .map((line) => ({
          invoiceLineId: line.invoice_line_id,
          subscriptionPeriodId: line.subscription_period_id,
          billingMonth: toBillingMonth(line.billing_month),
          outstandingAmount: Number(line.line_total) - Number(line.paid_amount),
        }));

      let allocations;
      try {
        allocations = allocateMonthPayments(normalizedMonthPayments, lines);
      } catch (error) {
        throw new AppError(error.message, 400, "INVALID_ALLOCATION_AMOUNT");
      }

      const collectionId = await CollectionRepository.createCollection(transaction, {
        contractId: parsedContractId,
        receiptNumber: receiptNumber.trim(),
        representativeId: contract.representative_id,
        paymentMethodId: parsedPaymentMethodId,
        amount: parsedAmount,
        collectedAt: collectionDate,
        collectionReason: normalizedCollectionReason,
        notes: notes || null,
        // The monthly-subscription endpoint exposes its required receipt
        // number at the top level; mirror it in payment details as well.
        paymentDetails: {
          ...(paymentDetails && typeof paymentDetails === "object" ? paymentDetails : {}),
          receiptNumber: paymentDetails?.receiptNumber ?? receiptNumber.trim(),
        },
        createdBy: userId,
      });

      const collectionLines = [];
      for (const allocation of allocations) {
        const collectionLineId = await CollectionRepository.createCollectionLine(transaction, {
          collectionId,
          invoiceLineId: allocation.invoiceLineId,
          amountPaid: allocation.amountPaid,
          notes: `Automatic allocation for ${allocation.billingMonth}`,
          createdBy: userId,
        });
        collectionLines.push({ id: collectionLineId, ...allocation });
      }

      const paidBillingMonths = await CollectionRepository.getFullyPaidBillingMonths(
        transaction,
        parsedContractId
      );
      const paymentState = derivePaymentState(
        contract.next_subscription_due_date,
        paidBillingMonths.map((month) => toBillingMonth(month))
      );
      if (paymentState.advanced) {
        await CollectionRepository.updateContractPaymentState(
          transaction,
          parsedContractId,
          paymentState,
          userId
        );
      }

      if (!existingTransaction) await transaction.commit();
      return {
        collectionId,
        receiptNumber: receiptNumber.trim(),
        contractId: parsedContractId,
        amount: parsedAmount,
        allocatedAmount: allocations.reduce((total, allocation) => total + allocation.amountPaid, 0),
        allocations: collectionLines,
        paymentState,
      };
    } catch (error) {
      try {
        if (!existingTransaction) await transaction.rollback();
      } catch {}
      throw error;
    }
  }

  async create(data, userId) {

    if (data?.collectionType === "JOINING_FEE") {
      throw new AppError("Use the joining-fee collection endpoint for this payment.", 400);
    }
    if (data?.serviceRequestId !== undefined && Array.isArray(data?.payments)) {
      return this.createAdditionalServiceSplitCollection(data, userId);
    }

    const {
      contractId,
      representativeId,
      paymentMethodId,
      amount,
      collectedAt,
      collectionReason,
      notes,
      paymentDetails,
      serviceRequestId,
      allocations = [], // Array of { invoiceLineId, amountPaid, notes }
    } = data;
    const normalizedCollectionReason = normalizeCollectionReason(collectionReason, "تحصيل عام");

    const pool = await db;
    const transaction = new sql.Transaction(pool);

    try {

      await transaction.begin();

      // Generate receipt number
      const receiptNumber = String(Date.now());

      let resolvedAllocations = allocations;
      if (serviceRequestId !== undefined && serviceRequestId !== null) {
        const parsedServiceRequestId = Number(serviceRequestId);
        const parsedContractId = Number(contractId);
        if (!Number.isInteger(parsedServiceRequestId) || parsedServiceRequestId <= 0) {
          throw new AppError("serviceRequestId must be a positive integer.", 400);
        }

        const outstandingLines = await CollectionRepository.getAdditionalServiceRequestOutstandingLines(
          transaction,
          parsedServiceRequestId,
          parsedContractId,
        );
        if (!outstandingLines.length) {
          throw new AppError("No outstanding additional-service balance was found for this request.", 400);
        }

        const outstandingCents = outstandingLines.reduce(
          (total, line) => total + Math.round(Number(line.outstanding_amount) * 100),
          0,
        );
        if (Math.round(Number(amount) * 100) !== outstandingCents) {
          throw new AppError("Additional services must be collected in one full payment.", 400, "ADDITIONAL_SERVICE_FULL_PAYMENT_REQUIRED");
        }

        // The server, not the browser, determines the invoice-line allocations.
        resolvedAllocations = outstandingLines.map((line) => ({
          invoiceLineId: Number(line.invoice_line_id),
          amountPaid: Number(line.outstanding_amount),
          notes: `تحصيل طلب خدمات إضافية #${parsedServiceRequestId}`,
        }));
      }

      if (!Array.isArray(resolvedAllocations) || !resolvedAllocations.length) {
        throw new AppError("At least one invoice-line allocation is required.", 400);
      }

      const totalAllocated = resolvedAllocations.reduce(
        (total, allocation) => total + Number(allocation.amountPaid || 0),
        0,
      );
      if (Number(totalAllocated.toFixed(2)) !== Number(Number(amount).toFixed(2))) {
        throw new AppError("Total allocated amount must equal collection amount", 400);
      }

      // Validate invoice lines
      for (const allocation of resolvedAllocations) {

        const invoiceLine =
          await CollectionRepository
            .getInvoiceLineForCollection(
              transaction,
              allocation.invoiceLineId
            );

        if (!invoiceLine) {
          throw new AppError(
            `Invoice line ${allocation.invoiceLineId} not found`,
            404
          );
        }

        const lineTotal =
          Number(invoiceLine.line_total);

        const paidAmount =
          Number(invoiceLine.paid_amount);

        const outstanding =
          lineTotal - paidAmount;

        if (
          Number(allocation.amountPaid) >
          outstanding
        ) {
          throw new AppError(
            `Payment exceeds outstanding amount for invoice line ${allocation.invoiceLineId}`,
            400
          );
        }
      }

      // Create collection
      const collectionId =
        await CollectionRepository.createCollection(
          transaction,
          {
            contractId,
            receiptNumber,
            representativeId,
            paymentMethodId,
            amount,
            collectedAt,
            collectionReason: normalizedCollectionReason,
            notes,
            paymentDetails: paymentDetails || null,
            createdBy: userId,
          }
        );

      // Create collection lines
      const collectionLines = [];

      for (const allocation of resolvedAllocations) {

        const collectionLineId =
          await CollectionRepository
            .createCollectionLine(
              transaction,
              {
                collectionId,
                invoiceLineId:
                  allocation.invoiceLineId,
                amountPaid:
                  allocation.amountPaid,
                notes:
                  allocation.notes || null,
                createdBy: userId,
              }
            );

        collectionLines.push({
          id: collectionLineId,
          invoiceLineId:
            allocation.invoiceLineId,
          amountPaid:
            Number(allocation.amountPaid),
        });
      }

      await transaction.commit();

      return {
        collectionId,
        receiptNumber,
        contractId,
        representativeId,
        paymentMethodId,
        amount: Number(amount),
        collectedAt,
        collectionReason: normalizedCollectionReason,
        notes,
        lines: collectionLines,
      };

    } catch (error) {

      try {
        await transaction.rollback();
      } catch {}

      throw error;
    }
  }
}

export default new CollectionService();
