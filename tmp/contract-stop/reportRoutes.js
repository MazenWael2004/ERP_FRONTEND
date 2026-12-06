// src/features/reports/reportRoutes.js

import express from "express";
import { additionalServiceRequestsReport } from './additionalServiceRequestsReport.js';
import reportController from "./reportController.js";
import { authenticateToken } from '../../middlewares/authMiddleware.js';
import { authorize } from '../../middlewares/authorizeMiddleware.js';

import { targetAssignmentHistory } from './targetAssignmentHistory.js';
import { contractChangeHistory } from './contractChangeHistory.js';

const router = express.Router();
router.get('/contract-change-history', authenticateToken, authorize('/contract-change-history-report', 'READ'), contractChangeHistory);
router.get('/target-assignment-history', authenticateToken, authorize('/target-assignment-history-report', 'READ'), targetAssignmentHistory);
router.get('/additional-service-requests', authenticateToken, authorize('/additional-service-requests-report', 'READ'), additionalServiceRequestsReport);

router.get('/field-visits', authenticateToken, authorize('/field-visits-report', 'READ'), reportController.getFieldVisitsReport);

router.get(
  "/accounts-receivable",
  reportController.getAccountsReceivable
);

router.get('/collections', authenticateToken, authorize('/operational-reports', 'READ'), reportController.getCollectionsReport);
router.get('/refunded-collections', authenticateToken, authorize('/refunded-collections-report', 'READ'), reportController.getRefundedCollectionsReport);
router.get('/hardware', authenticateToken, authorize('/operational-reports', 'READ'), reportController.getHardwareReport);
router.get('/additional-units', authenticateToken, authorize('/operational-reports', 'READ'), reportController.getAdditionalUnitsReport);
router.get('/replication-services', authenticateToken, authorize('/operational-reports', 'READ'), reportController.getReplicationServicesReport);
router.get('/subscription-dues', authenticateToken, authorize('/subscription-dues-report', 'READ'), reportController.getSubscriptionDuesReport);
router.get('/sales', authenticateToken, authorize('/operational-reports', 'READ'), reportController.getSalesReport);
router.get('/action-history', authenticateToken, authorize('/action-history-report', 'READ'), reportController.getActionHistoryReport);
router.get('/ticket-history-audit', authenticateToken, authorize('/ticket-history-audit-report', 'READ'), reportController.getTicketHistoryAuditReport);
router.get('/rejected-contracts', authenticateToken, authorize('/rejected-contracts-report', 'READ'), reportController.getRejectedContractsReport);
router.get('/masterfile', authenticateToken, reportController.getMasterfileReport);
router.get(
  '/contract-contacts',
  authenticateToken,
  authorize('/contract-contacts-report', 'READ'),
  reportController.getContractContactsReport
);

export default router;
