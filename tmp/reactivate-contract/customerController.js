import CustomerService from '../customers/customerService.js';
import AppError from '../../errors/AppError.js';



class CustomerController{
    async getInactiveContractDetails(req, res, next) {
      try { res.json({ success: true, data: await CustomerService.getInactiveContractDetails(Number(req.user.userId), Number(req.params.contractId)) }); }
      catch (error) { next(error); }
    }

    async getInactiveContracts(req, res, next) {
      try { res.json({ success: true, data: await CustomerService.getInactiveContracts(Number(req.user.userId)) }); }
      catch (error) { next(error); }
    }

    async createCustomer(req,res,next){
      try {
        const payload = req.body;
        // English customer names are retired. Ignore the legacy field if an
        // older client still sends it.
        delete payload.customerNameEn;
        const jsonFields = [
          'address',
          'contacts',
          'selectedMonths',
          'monthPayments',
          'additionalServices',
          'hardwareDevices',
          'paymentDetails',
          'initialPayments',
          'addOnPayment',
        ];
        const emptyJsonValues = {
          address: {},
          contacts: [],
          selectedMonths: [],
          monthPayments: [],
          additionalServices: [],
          hardwareDevices: [],
          paymentDetails: {},
          initialPayments: [],
          addOnPayment: null,
        };

        for (const field of jsonFields) {
          if (typeof payload[field] !== 'string') continue;

          const rawValue = payload[field].trim();
          if (!rawValue) {
            payload[field] = emptyJsonValues[field];
            continue;
          }

          try {
            payload[field] = JSON.parse(rawValue);
          } catch {
            throw new AppError(field + ' must be valid JSON.', 400);
          }
        }

        const numericFields = [
          'customerTypeId', 'commercialActivityId', 'zoneId', 'programId', 'mainSubscriptionServiceId', 'repAssistantId',
          'paymentAmount', 'paymentMethodId', 'subscriptionDiscountPercentage',
          'joiningFeeDiscountPercentage',
        ];

        for (const field of numericFields) {
          if (typeof payload[field] === 'string') {
            payload[field] = payload[field] === '' ? null : Number(payload[field]);
          }
        }

        const documents = req.files || [];
        const createdBy = Number(req.user?.userId);
        const newCustomer = await CustomerService.createCustomer(payload, documents, createdBy, req.t);
        res.status(201).json({
            message:req.t("CUSTOMER_SUCCESSFULLY_CREATED"),
            data:newCustomer,
        })
      } catch (error) {
        next(error)
      }
    };
    async getNextCustomerCodePreview(req, res, next){
        try {
            const code = await CustomerService.getNextCustomerCodePreview();
            res.status(200).json({ data: { code } });
        } catch (error) {
            next(error);
        }
    }

    async getCommercialActivities(req, res, next) {
        try {
            const activities = await CustomerService.getActiveCommercialActivities();
            return res.status(200).json({ data: activities });
        } catch (error) {
            next(error);
        }
    }

    async getCustomers(req,res,next){
        try {
            const customers = req.query.options === 'parent'
                ? await CustomerService.getActiveCustomerOptions()
                : await CustomerService.getAllCustomers();
            res.status(200).json({
                message:req.t("CUSTOMERS_SUCCESSFULLY_RETRIEVED"),
                data:customers,
            });
        } catch (error) {
            next(error);
        }
    };

    async getCustomerById(req,res,next){
        try {
            const customerId = Number(req.params.customerId);
            const customer = await CustomerService.getCustomerById(customerId,req.t);
            res.status(200).json({
                message:req.t("CUSTOMER_INFO_RETRIEVED"),
                data:customer
            })
        } catch (error) {
            next(error);
        }
    }

    async editCustomer(req, res, next) {
    try {
        const customerId = Number(req.params.customerId);

        const customerData = {
            ...req.body,

            // IDs of documents that the user kept
            existingDocuments: JSON.parse(
                req.body.existingDocuments || "[]"
            ),
        };
        delete customerData.nameEn;

        const editedBy = req.user.userId;

        // New uploaded files
        const files = req.files || [];

        const updatedCustomer = await CustomerService.editCustomer(
            customerId,
            customerData,
            files,
            editedBy,
            req.t
        );

        res.status(200).json({
            message: req.t("CUSTOMER_UPDATED_SUCCESSFULLY"),
            data: updatedCustomer
        });

    } catch (error) {
        next(error);
    }
}

    async deleteCustomer(req,res,next){
        try {
            const customerId = Number(req.params.customerId);
            console.log(customerId);
            const deletedBy = req.user['userId'];
            await CustomerService.softDelete(customerId,deletedBy,req.t);
            
            res.status(200).json({
             message:req.t("CUSTOMER_SUCCESSFULLY_DELETED")
            })
        } catch (error) {
            next(error);
        }
    }

    async checkExists(req, res, next) {
          try {
            const { field, value,excludeId } = req.query;
        
            const exists = await CustomerService.checkExists(field, value,excludeId);
        
            res.status(200).json({
              success: true,
              exists,
            });
          } catch (error) {
            next(error);
          }
        }

        async getCustomersWithFiltering(req, res, next) {
    try {
        const customers =
            await CustomerService.getCustomersWithFiltering(req.query);

        return res.status(200).json({
            data: customers,
        });
    } catch (error) {
        next(error);
    }
}

async getContractsAwaitingForApproval(req,res,next){
  try {
            const customers = await CustomerService.getContractsAwaitingForApproval();
            res.status(200).json({
                message:req.t("CUSTOMERS_SUCCESSFULLY_RETRIEVED"),
                data:customers,
            });
        } catch (error) {
            next(error);
        }
};

async getContractsInOrganizationalScope(req, res, next) {
    try {
        const result = await CustomerService.getContractsInOrganizationalScope(
            req.user.userId
        );

        return res.status(200).json({
            data: result.contracts,
            scope: result.scope,
        });
    } catch (error) {
        next(error);
    }
};

async getPaidMonths(req,res,next){
    try {
        const contractId =Number(req.params.contractId);
        const monthsPaid = await CustomerService.getPaidMonthsForASpecificContract(contractId);
        res.status(200).json({
            message:"Paid Months Retrived Successfully",
            data:monthsPaid
        })
    } catch (error) {
        next(error);
    }
}
}


export default new CustomerController();
