import CustomerController from './customerController.js';
import express from 'express';
import { authenticateToken } from '../../middlewares/authMiddleware.js';
import { authorize } from '../../middlewares/authorizeMiddleware.js';
import upload from '../../config/customerUpload.js';
import { reactivateContract } from './reactivateContract.js';

const router = express.Router();
// fix later......
router.post(
    '/',
    authenticateToken,
    upload.array('documents', 5),
    CustomerController.createCustomer
);


router.get('/inactive-contracts', authenticateToken, authorize('/add-new-contract', 'READ'), CustomerController.getInactiveContracts);
router.get('/inactive-contracts/:contractId', authenticateToken, authorize('/add-new-contract', 'READ'), CustomerController.getInactiveContractDetails);
router.post('/inactive-contracts/:contractId/reactivate', authenticateToken, authorize('/add-new-contract', 'READ'), upload.array('documents', 5), reactivateContract);

router.get(
    "/pending-contracts",
    authenticateToken,
    CustomerController.getContractsAwaitingForApproval
);

router.get(
    "/scoped-contracts",
    authenticateToken,
    CustomerController.getContractsInOrganizationalScope
);

router.get(
    "/:contractId/paid-months",
    authenticateToken,
    CustomerController.getPaidMonths
)

router.get(
    "/next-code",
    authenticateToken,
    CustomerController.getNextCustomerCodePreview
);
router.get(
    "/commercial-activities",
    authenticateToken,
    CustomerController.getCommercialActivities
);
router.get(
    '/',
    authenticateToken,
    // authorize("/customers", "READ"),
    CustomerController.getCustomers
);

router.get(
    '/filter',
    authenticateToken,
    authorize("/customers", "READ"),
    CustomerController.getCustomersWithFiltering
);

router.get("/check",
    authenticateToken,
    authorize("/customers","READ"),
    CustomerController.checkExists
);

router.get(
    "/:customerId",
    authenticateToken,
    // authorize("/customers", "READ"),
    CustomerController.getCustomerById
);

router.patch(
    "/:customerId",
    authenticateToken,
    // authorize("/customers", "WRITE"),
    upload.array("documents"),
    CustomerController.editCustomer
);

router.delete(
    "/:customerId",
    authenticateToken,
    authorize("/customers", "DELETE"),
    CustomerController.deleteCustomer
);






export default router;
