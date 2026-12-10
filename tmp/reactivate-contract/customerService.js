import AppError from '../../errors/AppError.js';
import CustomerRepository from "../customers/customerRepository.js";
import db, { sql } from "../../config/db.js";
import GeographyRepository from "../geography/geographyRepository.js";
import UserRoleRepository from "../user_roles/user_roleRepository.js";
import { CONTRACT_SCOPE, resolveContractScope } from "./contractScope.js";
import { notifyCallCenterContractCheck } from '../notifications/notificationService.js';
import fs from "node:fs/promises";
import { inactiveContractSnapshot } from "./inactiveContractSnapshot.js";

function normalizeContractLocation(address = {}) {
    const googleMapsUrl = String(address.googleMapsUrl ?? "").trim() || null;

    if (googleMapsUrl) {
        if (googleMapsUrl.length > 2048) {
            throw new AppError("googleMapsUrl cannot exceed 2048 characters.", 400);
        }

        let hostname;
        try {
            hostname = new URL(googleMapsUrl).hostname.toLowerCase();
        } catch {
            throw new AppError("googleMapsUrl must be a valid Google Maps URL.", 400);
        }

        const isGoogleMapsUrl =
            hostname === "maps.app.goo.gl" ||
            hostname === "google.com" ||
            hostname.endsWith(".google.com");

        if (!isGoogleMapsUrl) {
            throw new AppError("googleMapsUrl must be a Google Maps URL.", 400);
        }
    }

    const parseCoordinate = (value, name, minimum, maximum) => {
        if (value === undefined || value === null || String(value).trim() === "") {
            return null;
        }

        const coordinate = Number(value);
        if (!Number.isFinite(coordinate) || coordinate < minimum || coordinate > maximum) {
            throw new AppError(`${name} must be between ${minimum} and ${maximum}.`, 400);
        }

        return Number(coordinate.toFixed(6));
    };

    const latitude = parseCoordinate(address.latitude, "latitude", -90, 90);
    const longitude = parseCoordinate(address.longitude, "longitude", -180, 180);

    if ((latitude === null) !== (longitude === null)) {
        throw new AppError("latitude and longitude must be provided together.", 400);
    }

    return { googleMapsUrl, latitude, longitude };
}

function normalizeTaxRegistration(customerData) {
    const requestedType = customerData.taxRegistrationType ?? 'TAX_NUMBER';
    if (!['TAX_NUMBER', 'NATIONAL_ID'].includes(requestedType)) {
        throw new AppError('taxRegistrationType must be TAX_NUMBER or NATIONAL_ID.', 400);
    }

    const taxNumber = String(customerData.taxNumber ?? '').replace(/\D/g, '');
    const taxExemptionNationalId = String(customerData.taxExemptionNationalId ?? '').replace(/\D/g, '');
    const taxExemptionComment = String(customerData.taxExemptionComment ?? '').trim();

    if (requestedType === 'TAX_NUMBER') {
        if (!/^\d{9}$/.test(taxNumber)) {
            throw new AppError('Tax number must contain exactly 9 digits.', 400);
        }
        return { taxRegistrationType: 'TAX_NUMBER', taxNumber, taxExemptionNationalId: null, taxExemptionComment: null };
    }

    if (!/^\d{14}$/.test(taxExemptionNationalId)) {
        throw new AppError('National ID must contain exactly 14 digits when no tax number is available.', 400);
    }
    if (taxExemptionComment.length < 3 || taxExemptionComment.length > 1000) {
        throw new AppError('A comment of 3 to 1000 characters is required when no tax number is available.', 400);
    }

    return { taxRegistrationType: 'NATIONAL_ID', taxNumber: null, taxExemptionNationalId, taxExemptionComment };
}

function normalizeCommercialRegistration(structure, registrationNumber) {
    const value = String(registrationNumber ?? '').trim();
    const isChain = String(structure ?? '').toUpperCase() === 'CHAIN';

    if (isChain && !value) {
        throw new AppError('A commercial registration number is required for chain customers.', 400);
    }
    if (value && !/^\d+$/.test(value)) {
        throw new AppError('Commercial registration number must contain digits only.', 400);
    }

    return value || null;
}

function normalizeCustomerStructure(structure, parentCustomerId) {
    const normalizedStructure = String(structure ?? '').trim().toUpperCase();
    const hasParent = Number.isInteger(Number(parentCustomerId)) && Number(parentCustomerId) > 0;

    if (!['SINGLE', 'CHAIN', 'BRANCH'].includes(normalizedStructure)) {
        throw new AppError('Customer structure must be SINGLE, CHAIN, or BRANCH.', 400);
    }

    // Earlier clients used CHAIN for a branch with a selected parent. Preserve
    // those requests while storing the explicit branch value going forward.
    if (normalizedStructure === 'CHAIN' && hasParent) {
        return 'BRANCH';
    }

    return normalizedStructure;
}

function normalizeCustomerCreateDatabaseError(error) {
    const isDuplicateKey = [2601, 2627].includes(Number(error?.number));
    if (!isDuplicateKey) {
        return error;
    }

    return new AppError(
        'A customer with the same unique details already exists.',
        409,
        'DUPLICATE_CUSTOMER'
    );
}

async function resolveChainParent({ structure, parentCustomerId, customerTypeId, customerId = null, transaction }) {
    if (String(structure || '').toUpperCase() !== 'BRANCH') {
        return null;
    }

    const normalizedParentId = Number(parentCustomerId);
    if (!Number.isInteger(normalizedParentId) || normalizedParentId <= 0) {
        throw new AppError('A parent chain is required for branch customers.', 400);
    }
    if (customerId && normalizedParentId === Number(customerId)) {
        throw new AppError('A customer cannot be its own parent.', 400);
    }

    const result = await transaction.request()
        .input('parentCustomerId', sql.Int, normalizedParentId)
        .query(`
            SELECT id
            FROM customers
            WHERE id = @parentCustomerId
              AND is_deleted = 0
              AND structure = 'CHAIN'
              AND parent_customer_id IS NULL;
        `);

    if (!result.recordset[0]) {
        throw new AppError('The selected parent chain is unavailable.', 400);
    }

    return normalizedParentId;
}

class CustomerService {
    constructor() {
        this.CustomerRepository = CustomerRepository;
    }


    async getAllCustomers(){
        return await CustomerRepository.get();
    }

    async getActiveCustomerOptions(){
        return await CustomerRepository.getActiveCustomerOptions();
    }

    async getNextCustomerCodePreview(){
        return await CustomerRepository.getNextCustomerCodePreview();
    }

    async getActiveCommercialActivities() {
        return CustomerRepository.getActiveCommercialActivities();
    }

   async createCustomer(customerData, documents = [], createdBy, t) {
    const transaction = new sql.Transaction(db);

    try {
        await transaction.begin();

        const taxRegistration = normalizeTaxRegistration(customerData);
        const normalizedLocation = normalizeContractLocation(customerData.address);
        const normalizedCustomerData = {
            ...customerData,
            ...taxRegistration,
            structure: normalizeCustomerStructure(customerData.structure, customerData.parentCustomerId),
            registrationNumber: normalizeCommercialRegistration(
                normalizeCustomerStructure(customerData.structure, customerData.parentCustomerId),
                customerData.registrationNumber
            ),
            address: {
                ...customerData.address,
                ...normalizedLocation,
            },
        };
        normalizedCustomerData.parentCustomerId = await resolveChainParent({
            structure: normalizedCustomerData.structure,
            parentCustomerId: normalizedCustomerData.parentCustomerId,
            customerTypeId: normalizedCustomerData.customerTypeId,
            transaction,
        });

        const customerTypeResult = await transaction.request()
            .input('customerTypeId', sql.Int, Number(normalizedCustomerData.customerTypeId))
            .query(`
                SELECT code
                FROM dbo.customer_types
                WHERE id = @customerTypeId AND is_deleted = 0;
            `);
        const customerType = customerTypeResult.recordset[0];
        if (!customerType) {
            throw new AppError('The selected customer type is unavailable.', 400);
        }

        const requestedCommercialActivityId = normalizedCustomerData.commercialActivityId;
        if (customerType.code !== 'COMMERCIAL') {
            if (requestedCommercialActivityId !== undefined && requestedCommercialActivityId !== null && requestedCommercialActivityId !== '') {
                throw new AppError('Commercial activity can only be selected for commercial customers.', 400);
            }
            normalizedCustomerData.commercialActivityId = null;
        } else {
            const commercialActivityId = Number(requestedCommercialActivityId);
            if (!Number.isInteger(commercialActivityId) || commercialActivityId <= 0) {
                throw new AppError('A commercial activity is required for commercial customers.', 400);
            }
            const activityResult = await transaction.request()
                .input('commercialActivityId', sql.Int, commercialActivityId)
                .query(`
                    SELECT id
                    FROM dbo.commercial_activities
                    WHERE id = @commercialActivityId AND is_active = 1;
                `);
            if (!activityResult.recordset[0]) {
                throw new AppError('The selected commercial activity is unavailable.', 400);
            }
            normalizedCustomerData.commercialActivityId = commercialActivityId;
        }

        const hasGeographyAddress = Boolean(
            normalizedCustomerData.address?.governorateId ||
            normalizedCustomerData.address?.districtId ||
            normalizedCustomerData.address?.shiyakhaId
        );
        const resolvedGeographyAddress = hasGeographyAddress
            ? await GeographyRepository.resolveContractAddress(transaction, normalizedCustomerData.address)
            : null;

        if (hasGeographyAddress && !resolvedGeographyAddress) {
            throw new AppError(
                "The selected geographic divisions do not form a valid hierarchy.",
                400,
                "INVALID_GEOGRAPHY_HIERARCHY"
            );
        }

        const [
            existingNameAr,
            existingTaxNumber,
            existingRegistrationNumber,
        ] = await Promise.all([
            this.CustomerRepository.findByNameAr(customerData.customerNameAr),
            normalizedCustomerData.taxNumber
                ? this.CustomerRepository.findByTaxNumber(normalizedCustomerData.taxNumber)
                : Promise.resolve(null),
            normalizedCustomerData.registrationNumber
                ? this.CustomerRepository.findByRegistrationNumber(normalizedCustomerData.registrationNumber)
                : Promise.resolve(null),
        ]);

        if (existingNameAr) {
            throw new AppError(t("CUSTOMER_NAME_AR_EXISTS"), 409);
        }



        if (existingTaxNumber) {
            throw new AppError(t("CUSTOMER_TAX_NUMBER_EXISTS"), 409);
        }

        if (existingRegistrationNumber) {
            throw new AppError(
                t("CUSTOMER_REGISTRATION_NUMBER_EXISTS"),
                409
            );
        }

        // Validate contacts (check for phone number,national id and email)
        const contacts = customerData.contacts ?? [];




        const createdContract = await this.CustomerRepository.create(
            { ...normalizedCustomerData, documents, resolvedGeographyAddress },
            createdBy,
            transaction
        );

        await transaction.commit();

        try {
            await notifyCallCenterContractCheck({
                callCenterUserId: createdContract.checkingAssigneeId,
                contractId: createdContract.contractId,
                customerName: normalizedCustomerData.customerNameAr,
            });
        } catch (notificationError) {
            console.error('Unable to notify Call Center about a contract check:', notificationError);
        }

        return createdContract;

    } catch (error) {
        try {
            await transaction.rollback();
        } catch (rollbackError) {
            console.error(
                "Transaction rollback failed:",
                rollbackError
            );
        }

        await Promise.all(
            documents.map((file) => file?.path && fs.unlink(file.path).catch(() => undefined))
        );

        throw normalizeCustomerCreateDatabaseError(error);
    }
}


    async getCustomerById(customerId,t){
        const existingCustomer = await CustomerRepository.getById(customerId);
        if(!existingCustomer){
            throw new AppError(t("CUSTOMER_NOT_FOUND"),404);
        }

        return existingCustomer;
    };

    async editCustomer(customerId,customerData,files,currentUserIdUsingSystem,t){
        const customer = await CustomerRepository.findById(customerId);
        if(!customer){
            throw new AppError(t("CUSTOMER_NOT_FOUND"),404)
        }

          // 2. Empty request?
    if (Object.keys(customerData).length === 0) {
        throw new AppError(
            "No fields provided.",
            400,
            "NO_FIELDS"
        );
    }

    if (customerData.structure !== undefined || customerData.parentCustomerId !== undefined) {
        customerData.structure = normalizeCustomerStructure(
            customerData.structure ?? customer.structure,
            customerData.parentCustomerId ?? customer.parent_customer_id,
        );
        customerData.parentCustomerId = await resolveChainParent({
            structure: customerData.structure,
            parentCustomerId: customerData.parentCustomerId ?? customer.parent_customer_id,
            customerTypeId: customerData.customerTypeId ?? customer.customer_type_id,
            customerId,
            transaction: db,
        });
    }

    const effectiveStructure = customerData.structure ?? customer.structure;
    const effectiveRegistrationNumber = customerData.registrationNumber !== undefined
        ? customerData.registrationNumber
        : (customer.registration_number ?? customer.registrationNumber);
    const normalizedRegistrationNumber = normalizeCommercialRegistration(
        effectiveStructure,
        effectiveRegistrationNumber
    );
    if (customerData.registrationNumber !== undefined) {
        customerData.registrationNumber = normalizedRegistrationNumber;
    }

if (customerData.nameAr!== undefined) {
    const existingCustomerNameAr = await CustomerRepository.findByNameAr(customerData.nameAr);

    if (existingCustomerNameAr && existingCustomerNameAr.id !== customerId) {
        throw new AppError(
             t("CUSTOMER_NAME_AR_EXISTS"),
            409,
        );
    }
}



if (customerData.taxNumber !== undefined) {
    const existingCustomerTaxNumber = await CustomerRepository.findByTaxNumber(customerData.taxNumber);

    if (existingCustomerTaxNumber && existingCustomerTaxNumber.id !== customerId) {
        throw new AppError(
             t("CUSTOMER_TAX_NUMBER_EXISTS"),
            409,
        );
    }
}

if (customerData.registrationNumber !== undefined && customerData.registrationNumber) {
    const existingCustomerRegistrationNumber = await CustomerRepository.findByRegistrationNumber(customerData.registrationNumber);

    if (existingCustomerRegistrationNumber && existingCustomerRegistrationNumber.id !== customerId) {
        throw new AppError(
             t("CUSTOMER_REGISTRATION_NUMBER_EXISTS"),
            409,
        );
    }
}

if (customerData.telephoneNumber !== undefined) {
    const existingCustomerTelephoneNumber = await CustomerRepository.findByTelephoneNumber(customerData.telephoneNumber);

    if (existingCustomerTelephoneNumber && existingCustomerTelephoneNumber.id !== customerId) {
        throw new AppError(
             t("CUSTOMER_TELEPHONE_NUMBER_EXISTS"),
            409,
        );
    }
}


return await CustomerRepository.edit(customerId,customerData,files,currentUserIdUsingSystem);

    };

    async softDelete(customerId,deletedBy,t){
        const customer = await CustomerRepository.getById(customerId);
        if(!customer){
            throw new AppError(t("CUSTOMER_NOT_FOUND"),404)
        }
        return await CustomerRepository.softDelete(customerId,deletedBy);
    };

     async checkExists(field, value,excludeId) {
          return await CustomerRepository.exists(field, value,excludeId);
        }

        async getCustomersWithFiltering(customerData){
            return await CustomerRepository.getWithFiltering(customerData);
        };


        async approveContract(contractId,userId){
            return await CustomerRepository.approveContract(contractId,userId);
        }

        async addManagerNotes(contractId,managerNotes,userId){
            return await CustomerRepository.addManagerNotes(contractId,managerNotes,userId)
        }

        async getContractsAwaitingForApproval(){
            return await CustomerRepository.getContractsAwaitingForApproval();
        };

        async getInactiveContractDetails(userId, contractId) {
            if (!Number.isSafeInteger(contractId) || contractId < 1 || contractId > 2147483647) throw new AppError('Invalid contract ID.', 400);
            const accessible = await this.getInactiveContracts(userId);
            const contract = accessible.find((row) => Number(row.id) === contractId);
            if (!contract) throw new AppError('Inactive contract not found.', 404);
            const result = await db.request().input('id', sql.Int, contractId).query(`
              SELECT c.*, cu.name_ar AS customer_name_ar, cu.name_en AS customer_name_en,
                cu.customer_type_id, cu.commercial_activity_id, cu.structure, cu.parent_customer_id,
                cu.tax_registration_type, cu.tax_number, cu.tax_exemption_national_id,
                cu.tax_exemption_comment, cu.registration_number, cu.license_number,
                gg.source_id AS governorate_source_id, gd.source_id AS district_source_id, gs.source_id AS shiyakha_source_id
              FROM contracts c JOIN customers cu ON cu.id=c.customer_id AND cu.is_deleted=0
              LEFT JOIN geographic_divisions gg ON gg.id=c.geographic_governorate_id
              LEFT JOIN geographic_divisions gd ON gd.id=c.geographic_district_id
              LEFT JOIN geographic_divisions gs ON gs.id=c.geographic_shiyakha_id
              WHERE c.id=@id AND c.is_deleted=0 AND c.is_inactive=1;
              SELECT ct.id, ct.name_ar, ct.name_en, ct.contact_type, ct.national_id, ct.email,
                (SELECT p.id,p.phone_number,p.phone_type,p.is_primary FROM contact_phones p WHERE p.contact_id=ct.id AND p.is_deleted=0 FOR JSON PATH) AS phones
              FROM contracts c JOIN customer_contacts cc ON cc.customer_id=c.customer_id AND cc.is_deleted=0
              JOIN contacts ct ON ct.id=cc.contact_id AND ct.is_deleted=0
              WHERE c.id=@id AND c.is_deleted=0 AND c.is_inactive=1 ORDER BY cc.id;
              SELECT d.id,d.type,d.file_name,d.file_path FROM contracts c
              JOIN customer_documents d ON d.customer_id=c.customer_id AND d.is_deleted=0
              WHERE c.id=@id AND c.is_deleted=0 AND c.is_inactive=1 ORDER BY d.id;
            `);
            if (!result.recordsets[0][0]) throw new AppError('Inactive contract not found.', 404);
            const selectedContract = result.recordsets[0][0];
            const contacts = result.recordsets[1].map((row) => ({ ...row, phones: JSON.parse(row.phones || '[]') }));
            const documents = result.recordsets[2];
            const phones = contacts.flatMap((contact) => contact.phones.map((phone) => ({ ...phone, contact_id: contact.id })));
            return { contract: selectedContract, contacts, documents, snapshot: inactiveContractSnapshot(selectedContract, contacts, phones, documents) };
        }

        async getInactiveContracts(userId) {
            const roles = await UserRoleRepository.getRolesByUserId(userId);
            // Call center can stop any assigned pharmacy; allow the same role to
            // find inactive contracts here, subject to the route's READ permission.
            const scope = roles.some((role) => role.code === 'CALL_CENTER')
                ? CONTRACT_SCOPE.ALL
                : resolveContractScope(roles);
            if (scope === CONTRACT_SCOPE.NONE) throw new AppError('You are not authorized to view contracts.', 403);
            return CustomerRepository.getContractsInOrganizationalScope(userId, scope, true);
        }

        async getContractsInOrganizationalScope(userId) {
            const roles = await UserRoleRepository.getRolesByUserId(userId);
            const scope = resolveContractScope(roles);

            if (scope === CONTRACT_SCOPE.NONE) {
                throw new AppError("You are not authorized to view contracts.", 403);
            }

            const contracts = await CustomerRepository.getContractsInOrganizationalScope(
                userId,
                scope
            );

            return { scope, contracts };
        };


        async getPaidMonthsForASpecificContract(contractId){
            return await CustomerRepository.getAllPaidMonthsForASpecificContract(contractId);
        };



}

export { normalizeContractLocation, normalizeTaxRegistration, normalizeCommercialRegistration, normalizeCustomerStructure, resolveChainParent };
export default new CustomerService();
