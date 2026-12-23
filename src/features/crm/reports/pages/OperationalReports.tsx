import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BarChart3,
  Boxes,
  Check,
  ChevronsUpDown,
  Download,
  ReceiptText,
  RefreshCw,
  Repeat2,
  ShoppingCart,
} from 'lucide-react';

import * as XLSX from 'xlsx';

import { Button } from 'src/components/ui/button';

import { Card, CardContent, CardHeader, CardTitle } from 'src/components/ui/card';

import { Input } from 'src/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from 'src/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from 'src/components/ui/command';

import { Tabs, TabsContent, TabsList, TabsTrigger } from 'src/components/ui/tabs';

import {
  fetchAdditionalUnitsReport,
  fetchCollectionsReport,
  fetchHardwareReport,
  fetchReplicationServicesReport,
  fetchSalesReport,
} from '../api/reportsService';
import { excelDate } from '../excelDate';
import './operational-reports.css';

const money = (value: unknown) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(value || 0)) + ' ج.م';

const date = (value: unknown) =>
  value ? new Intl.DateTimeFormat('en-GB').format(new Date(String(value))) : '—';

const time12 = (value: unknown) => {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '—';
  const hour = Number(match[1]);
  if (hour > 23) return '—';
  return `${String(hour % 12 || 12).padStart(2, '0')}:${match[2]} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const toNumber = (value: unknown) => Number(value || 0);

const arabicMonth = (value: unknown) => {
  const months = ['', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  return months[Number(value)] || '—';
};

const workflowStatusLabels: Record<string, string> = {
  PENDING: 'قيد الانتظار',
  APPROVED: 'تمت الموافقة',
  UNDER_CHECKING: 'قيد المراجعة',
  UNDER_INSTALLATION: 'قيد التركيب',
  INSTALLED: 'تم التركيب',
  ACTIVATED: 'مفعل',
  DELIVERED: 'تم التسليم',
  REJECTED: 'مرفوض',
};

const workflowStatusLabel = (value: unknown) =>
  workflowStatusLabels[String(value)] || String(value || '—');

const customerStructureLabel = (value: unknown) =>
  ({ SINGLE: 'فرع مستقل', CHAIN: 'المقر الرئيسي لسلسلة', BRANCH: 'فرع تابع لسلسلة' } as Record<string, string>)[String(value || '').toUpperCase()] || '';

const collectionStatusLabels: Record<string, string> = {
  COLLECTED: 'تم التحصيل',
  TRANSFERRED: 'تم التوريد',
  SETTLED: 'تمت التسوية',
  REJECTED: 'مرفوض',
};

const collectionStatusLabel = (value: unknown) =>
  collectionStatusLabels[String(value)] || 'تم التحصيل';

const collectionExportRows = (receipts: any[]) => receipts.map((receipt: any) =>
        [
          receipt.customer_code || '',
          receipt.customer_name_ar || receipt.customer_name || '',
          excelDate(receipt.collected_at),
          time12(receipt.created_time),
          receipt.collector_name_ar || receipt.collector_name || '',
          receipt.collector_supervisor_name_ar || receipt.collector_supervisor_name || '',
          receipt.collector_manager_name_ar || receipt.collector_manager_name || '',
          receipt.receipt_number || '',
          toNumber(receipt.amount),
          receipt.payment_method_name_ar ||
            receipt.payment_method_name ||
            receipt.payment_method_code ||
            '',
          receipt.bank_name || '',
          receipt.reference_number || '',
          excelDate(receipt.transfer_date),
          receipt.cheque_number || '',
          receipt.collection_reason || '',
          receipt.subscription_month ? arabicMonth(receipt.subscription_month) : '',
          receipt.subscription_year || '',
          collectionStatusLabel(receipt.collection_workflow_status),
          excelDate(receipt.settled_at),
        ].reverse(),
      );

    const contactDetails = (sale: any) => {
      if (!sale.legacy_code) return { owner: sale.customer_owner_name, landline: sale.customer_landline, mobile: sale.customer_mobile };
      const phone = String(sale.legacy_phone || '').trim();
      const mobile = String(sale.legacy_mobile || '').trim();
      const isMobile = /^(?:\+?20|0)1[0125]\d{8}$/.test(phone.replace(/[\s()-]/g, ''));
      return {
        owner: sale.legacy_owner_name || sale.customer_owner_name,
        landline: isMobile ? '' : phone,
        mobile: [...new Set([isMobile ? phone : '', mobile].filter(Boolean))].join(' | '),
      };
    };

    const salesValues = (sale: any) => {
      const currentUnits = Number(sale.additional_units_quantity ?? 0);
      const legacyUnits = sale.legacy_additional_units;
      const hasLegacyUnits = legacyUnits != null && String(legacyUnits).trim() !== '' && Number.isFinite(Number(legacyUnits));
      const units = !sale.legacy_code
        ? sale.additional_units_quantity
        : hasLegacyUnits
          ? Number(legacyUnits) + currentUnits
          : currentUnits > 0 ? `${currentUnits} + غير معروف من البيانات المستوردة` : null;
      const offer = String(sale.legacy_offer || '').replace(/[()（）\s]/g, '').replace(/ى/g, 'ي');
      const isGoldenOffer = !!sale.legacy_code && offer === 'عرضذهبي6000';
      const isConfirmedCustomer = String(sale.legacy_code || '') === '686783';
      const monthly = sale.monthly_subscription_price;
      const canCalculateMonthly = isGoldenOffer && hasLegacyUnits && Number(legacyUnits) === 0 && currentUnits === 0 && monthly != null && Number.isFinite(Number(monthly));
      const monthlyAfterDiscount = isConfirmedCustomer ? 300 : canCalculateMonthly ? Math.round(Number(monthly) * 50) / 100 : null;
      const canCalculateTotal = canCalculateMonthly && Number(sale.joining_fee_before_discount) === 10000 && Number(sale.legacy_discount_amount) === 4000 && sale.additional_services_total != null && Number(sale.additional_services_total) === 0;
      return {
        units,
        monthly: sale.monthly_subscription_price,
        // Confirmed historical offer terms for this imported customer.
        subscriptionDiscount: isGoldenOffer || isConfirmedCustomer ? 50 : sale.legacy_code ? null : sale.subscription_discount_percentage,
        monthlyAfterDiscount: sale.legacy_code ? monthlyAfterDiscount : sale.monthly_subscription_after_discount,
        contractTotal: isConfirmedCustomer ? 7800 : sale.total_contract_value ?? (canCalculateTotal && monthlyAfterDiscount != null ? 6000 + 6 * monthlyAfterDiscount : null),
        joiningDiscount: sale.legacy_code
          ? sale.legacy_discount_amount
          : sale.joining_fee_before_discount == null || sale.joining_fee_after_discount == null
            ? null
            : Number(sale.joining_fee_before_discount) - Number(sale.joining_fee_after_discount),
        advance: sale.legacy_code ? sale.legacy_advance_amount : sale.advance_payment,
      };
    };


    // Order from left to right; the RTL table renders the array in reverse.
    const salesColumnOrder = [4, 3, 2, 12, 5, 20, 0, 1, 14, 15, 16, 17, 30, 22, 21, 7, 6, 8, 24, 9, 10, 25, 26, 29, 27, 23, 28, 18, 19, 13, 11];
    const orderSalesColumns = <T,>(values: T[]) => salesColumnOrder.map((index) => values[index]).reverse();

const salesExportRows = (sales: any[]) => sales.map((sale: any) =>
      [
          excelDate(sale.contract_date),
        sale.customer_code || '',
        sale.sales_responsible_name_ar || sale.sales_responsible_name_en || '',
        sale.sales_supervisor_name_ar || sale.sales_supervisor_name_en || '',
        sale.sales_manager_name_ar || sale.sales_manager_name_en || '',

        sale.customer_name_ar || sale.customer_name || '',
        sale.program_name_ar || sale.program_name || '',
        sale.legacy_offer || sale.contract_type_name_ar || sale.contract_type_name_en || sale.contract_type_code || '',

        sale.subscription_type_name_ar || sale.subscription_type_name_en || '',
        salesValues(sale).subscriptionDiscount == null ? '' : toNumber(salesValues(sale).subscriptionDiscount) / 100,
        salesValues(sale).monthlyAfterDiscount == null ? '' : toNumber(salesValues(sale).monthlyAfterDiscount),
        sale.legacy_code ? [sale.legacy_pharmacy_status, sale.legacy_approval].filter(Boolean).join(' — ') : workflowStatusLabel(sale.workflow_status),
        sale.establishment_status === 'NEW' ? 'جديدة' : sale.establishment_status === 'REACTIVATED' ? 'إعادة تفعيل' : '',
        sale.legacy_parent_name || sale.parent_customer_name_ar || sale.parent_customer_name_en || '',
        sale.address_governorate || '',
        sale.address_district || '',
        sale.address_shiyakha || '',
        sale.contract_address || '',
        sale.contract_notes || '',
        sale.manager_notes || '',
        contactDetails(sale).owner || '',
        contactDetails(sale).landline || '',
        contactDetails(sale).mobile || '',
        salesValues(sale).units ?? '',
        salesValues(sale).monthly == null ? '' : toNumber(salesValues(sale).monthly),
        salesValues(sale).joiningDiscount == null ? '' : toNumber(salesValues(sale).joiningDiscount),
        salesValues(sale).advance == null ? '' : toNumber(salesValues(sale).advance),
        customerStructureLabel(sale.customer_structure),
        excelDate(sale.installation_date),
        salesValues(sale).contractTotal == null ? '' : toNumber(salesValues(sale).contractTotal),
        sale.sales_zone_name_ar || sale.sales_zone_name_en || '',
      ],
    );

type ActiveReport = 'collections' | 'units' | 'replication' | 'sales' | 'hardware';

type ReportTableData = {
  title: string;

  sheetName: string;

  headers: string[];

  rows: Array<Array<string | number>>;

  exportRows: Array<Array<string | number>>;

  requestStatusColumn?: number;
};

type MetricData = {
  label: string;
  value: string;
  icon: ReactNode;
  featured?: boolean;
  helper?: string;
  breakdown?: Array<{ label: string; value: string }>;
};

export default function OperationalReports() {
  const today = new Date().toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(today.slice(0, 8) + '01');

  const [endDate, setEndDate] = useState(today);

  const [salesWorkflowStatus, setSalesWorkflowStatus] = useState('');
  const [salesCustomerCode, setSalesCustomerCode] = useState('');
  const [requestWorkflowStatus, setRequestWorkflowStatus] = useState('');

  const [active, setActive] = useState<ActiveReport>('collections');

  const [data, setData] = useState<any>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [collectionService, setCollectionService] = useState('');
  const [collectionDates, setCollectionDates] = useState({ start: startDate, end: endDate, service: '' });
  const [salesFilters, setSalesFilters] = useState({ start: startDate, end: endDate, status: '', code: '' });
  const loadSequence = useRef(0);

  const load = async (page = 1, from = startDate, to = endDate, service = collectionService, status = salesWorkflowStatus, code = salesCustomerCode) => {
    const requestId = ++loadSequence.current;
    setLoading(true);
    setError('');
    try {
      let nextData: any;
      if (active === 'collections') nextData = await fetchCollectionsReport(from, to, page, service);
      else if (active === 'units') nextData = await fetchAdditionalUnitsReport(startDate, endDate, requestWorkflowStatus || undefined);
      else if (active === 'replication') nextData = await fetchReplicationServicesReport(startDate, endDate, requestWorkflowStatus || undefined);
      else if (active === 'hardware') nextData = await fetchHardwareReport(startDate, endDate);
      else nextData = await fetchSalesReport(from, to, status || undefined, code, page);
      if (requestId !== loadSequence.current) return;
      setData(nextData);
      if (active === 'collections') setCollectionDates({ start: from, end: to, service });
      if (active === 'sales') setSalesFilters({ start: from, end: to, status, code });
    } catch {
      if (requestId === loadSequence.current) setError('تعذر تحميل التقرير. حاول مرة أخرى.');
    } finally {
      if (requestId === loadSequence.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (active !== 'sales') void load();
  }, [active]);

  useEffect(() => {
    if (active !== 'sales') return;
    ++loadSequence.current;
    setLoading(true);
    const timer = window.setTimeout(() => void load(), 400);
    return () => window.clearTimeout(timer);
  }, [active, salesCustomerCode, salesWorkflowStatus]);

  const summary = data?.summary || {};

  const table = useMemo<ReportTableData>(() => {
    if (active === 'hardware') {
      const hardwareRows = data?.rows || [];
      return {
        title: 'تقرير الأجهزة', sheetName: 'الأجهزة',
        headers: ['إجمالي البند', 'سعر الوحدة', 'الكمية', 'الجهاز', 'اسم العميل', 'كود العميل', 'المدير', 'المشرف', 'مقدم الطلب', 'رقم الطلب', 'تاريخ الطلب', 'تاريخ التنفيذ'],
        rows: hardwareRows.map((item: any) => [money(item.line_total), money(item.unit_price), toNumber(item.quantity).toLocaleString('en-US'), item.service_name_ar || item.service_name_en || '—', item.customer_name_ar || item.customer_name_en || '—', item.customer_code || '—', item.manager_name_ar || item.manager_name_en || '—', item.supervisor_name_ar || item.supervisor_name_en || '—', item.requester_name_ar || item.requester_name_en || '—', item.request_id, date(item.requested_at), item.execution_date_estimated ? `${date(item.executed_at)} (تقريبي)` : date(item.executed_at)]),
        exportRows: hardwareRows.map((item: any) => [toNumber(item.line_total), toNumber(item.unit_price), toNumber(item.quantity), item.service_name_ar || item.service_name_en || '', item.customer_name_ar || item.customer_name_en || '', item.customer_code || '—', item.manager_name_ar || item.manager_name_en || '', item.supervisor_name_ar || item.supervisor_name_en || '', item.requester_name_ar || item.requester_name_en || '', item.request_id, excelDate(item.requested_at), item.execution_date_estimated ? `${date(item.executed_at)} (تقريبي)` : excelDate(item.executed_at)]),
      };
    }
    if (active === 'collections') {
      const rows = (data?.receipts || []).map((receipt: any) =>
        [
          receipt.customer_code || '—',
          receipt.customer_name_ar || receipt.customer_name || '—',
          receipt.legacy_receipt_date_fallback ? `${date(receipt.collected_at)} (تاريخ إدخال بديل)` : date(receipt.collected_at),
          time12(receipt.created_time),
          receipt.collector_name_ar || receipt.collector_name || '—',
          receipt.collector_supervisor_name_ar || receipt.collector_supervisor_name || '—',
          receipt.collector_manager_name_ar || receipt.collector_manager_name || '—',
          receipt.receipt_number || '—',

          money(receipt.amount),
          receipt.payment_method_name_ar ||
            receipt.payment_method_name ||
            receipt.payment_method_code ||
            'غير محددة',
          receipt.bank_name || '—',
          receipt.reference_number || '—',
          date(receipt.transfer_date),
          receipt.cheque_number || '—',
          receipt.collection_reason || '—',
          arabicMonth(receipt.subscription_month),
          receipt.subscription_year || '—',
          collectionStatusLabel(receipt.collection_workflow_status),
          date(receipt.settled_at),
        ].reverse(),
      );

      const exportRows = collectionExportRows(data?.receipts || []);

      return {
        title: 'تقرير التحصيلات',
        sheetName: 'التحصيلات',
        headers: [
          'كود العميل',
          'اسم العميل',
          'تاريخ التحصيل',
          'وقت إنشاء التحصيل',
          'اسم المحصل',
          'المشرف',
          'المدير',
          'رقم الإيصال',
          'المبلغ',
          'طريقة الدفع',
          'اسم البنك',
          'الرقم المرجعي',
          'تاريخ الحوالة',
          'رقم الشيك',
          'الخدمة',
          'شهر الاشتراك',
          'سنة الاشتراك',
          'حالة التحصيل',
          'تاريخ التسوية',
        ].reverse(),
        rows,
        exportRows,
      };
    }

    if (active === 'units' || active === 'replication') {
      const isReplicationReport = active === 'replication';
      const contractorRole = (value: unknown) => {
        const role = String(value || '').toUpperCase();
        return role === 'OWNER' ? 'مالك' : ['TENANT', 'RENTER', 'LESSEE'].includes(role) ? 'مستأجر' : String(value || '');
      };
      const paymentStatus = (value: string) => ({ PAID: 'مسدد بالكامل', PARTIAL: 'مسدد جزئياً', UNPAID: 'غير مسدد', NO_INVOICE: 'لم تصدر فاتورة' } as Record<string, string>)[value] || '—';
      const rows = (data?.rows || []).map((unit: any) => {
        const values = [
          date(unit.requested_at),
          workflowStatusLabel(unit.request_workflow_status),
          unit.requested_by_name_ar || unit.requested_by_name || '—',
          unit.customer_code || '—',
          unit.customer_name_ar || unit.customer_name || '—',


          unit.service_name_ar || unit.service_name || '—',

          toNumber(unit.quantity).toLocaleString('en-US'),

          money(unit.unit_price),

          money(unit.line_total),
          unit.supervisor_name_ar || unit.supervisor_name_en || '—',
          unit.manager_name_ar || unit.manager_name_en || '—',
        ];
        return [values[8], values[1], ...(!isReplicationReport ? [paymentStatus(unit.payment_status)] : []), values[7], values[6], ...(!isReplicationReport ? [unit.new_subscription_total == null ? '—' : money(unit.new_subscription_total), unit.current_subscription_amount == null ? '—' : money(unit.current_subscription_amount)] : []), values[5], ...(!isReplicationReport ? [unit.contractor_landline || '—', unit.contractor_mobile || '—', contractorRole(unit.contractor_contact_type) || '—', unit.contractor_name_ar || unit.contractor_name_en || '—'] : []), values[4], values[3], values[10], values[9], values[2], values[0]];
      });

      const exportRows = (data?.rows || []).map((unit: any) => {
        const values = [
          excelDate(unit.requested_at),
          workflowStatusLabel(unit.request_workflow_status),
          unit.requested_by_name_ar || unit.requested_by_name || '',
          unit.customer_code || '',
          unit.customer_name_ar || unit.customer_name || '',
          unit.service_name_ar || unit.service_name || '',
          toNumber(unit.quantity),
          toNumber(unit.unit_price),
          toNumber(unit.line_total),
          unit.supervisor_name_ar || unit.supervisor_name_en || '',
          unit.manager_name_ar || unit.manager_name_en || '',
        ];
        return [values[8], values[1], ...(!isReplicationReport ? [paymentStatus(unit.payment_status)] : []), values[7], values[6], ...(!isReplicationReport ? [unit.new_subscription_total == null ? '' : toNumber(unit.new_subscription_total), unit.current_subscription_amount == null ? '' : toNumber(unit.current_subscription_amount)] : []), values[5], ...(!isReplicationReport ? [unit.contractor_landline || '', unit.contractor_mobile || '', contractorRole(unit.contractor_contact_type), unit.contractor_name_ar || unit.contractor_name_en || ''] : []), values[4], values[3], values[10], values[9], values[2], values[0]];
      });

      return {
        title: isReplicationReport ? 'تقرير خدمة النسخ' : 'تقرير الوحدات الإضافية',

        sheetName: isReplicationReport ? 'خدمة النسخ' : 'الوحدات الإضافية',

        headers: [
          'إجمالي البند',
          'حالة الطلب',
          ...(!isReplicationReport ? ['السداد'] : []),
          'سعر الوحدة',
          'الكمية',
          ...(!isReplicationReport ? ['الاشتراك الجديد', 'الاشتراك وقت الطلب'] : []),
          'الخدمة',
          ...(!isReplicationReport ? ['الهاتف الأرضي', 'محمول المتعاقد', 'صفة المتعاقد', 'اسم المتعاقد'] : []),
          'اسم العميل',
          'كود العميل',
          'المدير',
          'المشرف',
          'مقدم الطلب',
          'تاريخ الطلب',
        ],

        rows,

        exportRows,

        requestStatusColumn: 1,
      };
    }

    const matchingSales = data?.rows || [];
    const rows = matchingSales.map((sale: any) =>
      [
        date(sale.contract_date),
        sale.customer_code || '—',
        sale.sales_responsible_name_ar || sale.sales_responsible_name_en || '—',
        sale.sales_supervisor_name_ar || sale.sales_supervisor_name_en || '—',
        sale.sales_manager_name_ar || sale.sales_manager_name_en || '—',

        sale.customer_name_ar || sale.customer_name || '—',
        sale.program_name_ar || sale.program_name || '—',
        sale.legacy_offer || sale.contract_type_name_ar || sale.contract_type_name_en || sale.contract_type_code || '—',

        sale.subscription_type_name_ar || sale.subscription_type_name_en || '—',
        salesValues(sale).subscriptionDiscount == null ? '—' : `${toNumber(salesValues(sale).subscriptionDiscount).toLocaleString('en-US')}`,
        salesValues(sale).monthlyAfterDiscount == null ? '—' : money(salesValues(sale).monthlyAfterDiscount),
        sale.legacy_code ? [sale.legacy_pharmacy_status, sale.legacy_approval].filter(Boolean).join(' — ') || '—' : workflowStatusLabel(sale.workflow_status),
        sale.establishment_status === 'NEW' ? 'جديدة' : sale.establishment_status === 'REACTIVATED' ? 'إعادة تفعيل' : '—',
        sale.legacy_parent_name || sale.parent_customer_name_ar || sale.parent_customer_name_en || '—',
        sale.address_governorate || '—',
        sale.address_district || '—',
        sale.address_shiyakha || '—',
        sale.contract_address || '—',
        sale.contract_notes || '—',
        sale.manager_notes || '—',
        contactDetails(sale).owner || '—',
        contactDetails(sale).landline || '—',
        contactDetails(sale).mobile || '—',
        salesValues(sale).units == null || salesValues(sale).units === '' ? '—' : String(salesValues(sale).units),
        salesValues(sale).monthly == null ? '—' : money(salesValues(sale).monthly),
        salesValues(sale).joiningDiscount == null ? '—' : money(salesValues(sale).joiningDiscount),
        salesValues(sale).advance == null ? '—' : money(salesValues(sale).advance),
        customerStructureLabel(sale.customer_structure) || '—',
        date(sale.installation_date),
        salesValues(sale).contractTotal == null ? '—' : money(salesValues(sale).contractTotal),
        sale.sales_zone_name_ar || sale.sales_zone_name_en || '—',
      ],
    );

    const exportRows = salesExportRows(matchingSales);



    return {
      title: 'تقرير المبيعات',

      sheetName: 'المبيعات',

      headers: orderSalesColumns([
        'تاريخ العقد',
        'كود العميل',
        'مسؤول البيع',
        'المشرف',
        'المدير',

        'اسم العميل',
        'اسم البرنامج',
        'نوع التعاقد',

        'نوع الاشتراك',
        'نسبة خصم الاشتراك',
        'سعر الاشتراك بعد الخصم',
        'حالة العقد',
        'حالة المنشأة',
        'الصيدلية الرئيسية',
        'المحافظة',
        'المركز / القسم',
        'الشياخة',
        'الشارع',
        'ملاحظات العقد',
        'ملاحظات مدير البيع',
        'اسم صاحب المنشأة',
        'الهاتف الأرضي / الهاتف المسجل',
        'رقم الموبايل',
        'عدد الوحدات الإضافية',
        'الاشتراك الشهري',
        'خصم رسم الانضمام',
        'الدفعة المقدمة',
        'نوع الصيدلية',
        'تاريخ التركيب',
        'إجمالي العقد',
        'المنطقة',
      ]),

      rows: rows.map(orderSalesColumns),

      exportRows: exportRows.map(orderSalesColumns),
    };
  }, [active, data]);

  const exportToExcel = async () => {
    setExporting(true);
    try {
    const exportStart = active === 'collections' ? collectionDates.start : active === 'sales' ? salesFilters.start : startDate;
    const exportEnd = active === 'collections' ? collectionDates.end : active === 'sales' ? salesFilters.end : endDate;
    const exportRows = active === 'collections'
      ? collectionExportRows((await fetchCollectionsReport(exportStart, exportEnd, undefined, collectionDates.service)).receipts || [])
      : active === 'sales'
        ? salesExportRows((await fetchSalesReport(exportStart, exportEnd, salesFilters.status || undefined, salesFilters.code)).rows || []).map(orderSalesColumns)
        : table.exportRows;
    const reverseExportColumns = active === 'sales' || active === 'units';
    const worksheet = XLSX.utils.aoa_to_sheet([
      [table.title],

      ['من تاريخ', excelDate(exportStart)],

      ['إلى تاريخ', excelDate(exportEnd)],
      ...(active === 'collections' && collectionDates.service ? [['الخدمة', collectionDates.service]] : []),

      [],

      reverseExportColumns ? [...table.headers].reverse() : table.headers,

      ...exportRows.map((row) => reverseExportColumns ? [...row].reverse() : row),
    ]);

    worksheet['!cols'] = (reverseExportColumns ? [...table.headers].reverse() : table.headers)
      .map((header) => ({ wch: Math.max(header.length + 4, 16) }));

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, table.sheetName);

    XLSX.writeFile(workbook, `${table.sheetName}-${exportStart}-${exportEnd}.xlsx`);
    } catch {
      setError('تعذر تصدير التقرير. حاول مرة أخرى.');
    } finally {
      setExporting(false);
    }
  };

  const primaryMetric =
    active === 'hardware'
      ? { label: 'طلبات الأجهزة المنفذة', value: toNumber(summary.request_count).toLocaleString('en-US'), icon: <Boxes /> }
    : active === 'collections'
      ? {
          label: summary.has_legacy
            ? 'سجلات التحصيل (تشمل معاد الإنشاء)'
            : 'الإيصالات المحصلة',

          value: toNumber(summary.receipt_count).toLocaleString('en-US'),

          icon: <ReceiptText />,
        }
      : active === 'units'
        ? {
            label: 'عدد الوحدات الإضافية المباعة',

            value: toNumber(summary.units_count).toLocaleString('en-US'),

            icon: <Boxes />,
          }
        : active === 'replication'
          ? {
              label: 'عدد خدمات النسخ',

              value: toNumber(summary.units_count).toLocaleString('en-US'),

              icon: <Repeat2 />,
            }
          : {
              label: 'العقود المباعة',

              value: toNumber(summary.contract_count).toLocaleString('en-US'),

              icon: <ShoppingCart />,
            };

  const amountMetric =
    active === 'hardware'
      ? { label: 'إجمالي مبيعات الأجهزة', value: money(summary.total_amount) }
    : active === 'collections'
      ? { label: 'إجمالي المبالغ المحصلة', value: money(summary.total_received) }
      : active === 'units'
        ? { label: 'إجمالي قيمة الوحدات الإضافية', value: money(summary.total_amount) }
        : active === 'replication'
          ? { label: 'إجمالي قيمة خدمات النسخ', value: money(summary.total_amount) }
          : { label: 'قيمة المبيعات', value: money(summary.total_sales) };

  const collectionSettlementTotals = { settled: toNumber(summary.settled_amount), unsettled: toNumber(summary.unsettled_amount) };

  const programMetric =
    active === 'sales'
      ? {
          label: 'عدد البرامج',
          value: toNumber(summary.program_count).toLocaleString('en-US'),
          icon: <Boxes />,
        }
      : null;

  const metrics =
    active === 'sales'
      ? [
          { label: 'إجمالي قيمة العقود', value: money(summary.total_sales), icon: <BarChart3 />, featured: true, helper: 'شامل الخدمات الإضافية' },
          primaryMetric,
          { label: 'متوسط قيمة العقد', value: money(summary.average_sale), icon: <ShoppingCart /> },
          { label: 'إجمالي الاشتراكات بعد الخصم', value: money(summary.subscriptions_after_discount), icon: <Repeat2 />, helper: 'للفترات المحددة في العقود' },
          { label: 'إجمالي رسوم الانضمام', value: money(summary.joining_fees_after_discount), icon: <ReceiptText /> },
          { label: 'إجمالي الخدمات الإضافية', value: money(summary.additional_services_total), icon: <Boxes /> },
          // { label: 'إجمالي الدفعات المقدمة', value: money(summary.total_advance_payments), icon: <ReceiptText /> },
          { label: 'إجمالي المتبقي', value: money(summary.total_remaining_contract_balance), icon: <BarChart3 />, helper: 'للرسم الأساسي للعقود' },
          // programMetric,
        ].filter(Boolean) as MetricData[]
      : active === 'collections'
        ? [
            primaryMetric,
            {
              label: 'إجمالي المبالغ المحصلة',
              value: money(summary.total_received),
              icon: <BarChart3 />,
              breakdown: [
                { label: 'المسوّى', value: money(collectionSettlementTotals.settled) },
                { label: 'غير المسوّى', value: money(collectionSettlementTotals.unsettled) },
              ],
            },
          ]
        : active === 'units' || active === 'replication'
          ? [
              primaryMetric,
              {
                label: amountMetric.label,
                value: amountMetric.value,
                icon: <BarChart3 />,
                breakdown: [
                  { label: 'تمت الموافقة', value: money(summary.approved_amount) },
                  { label: 'مرفوض', value: money(summary.rejected_amount) },
                  { label: 'قيد الانتظار', value: money(summary.pending_amount) },
                ],
              },
            ]
        : [
          primaryMetric,
          { label: amountMetric.label, value: amountMetric.value, icon: <BarChart3 /> },
        ] as MetricData[];

  return (
    <div dir="rtl" className="space-y-6 text-right">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">تقارير التعاقدات </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            التحصيلات والوحدات الإضافية وخدمات النسخ ومبيعات العقود والأجهزة حسب الفترة.
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="operational-reports-filters p-4">
          <label className="grid gap-1 text-sm">
            <span className="font-bold">{active === 'hardware' ? 'من تاريخ التنفيذ' : 'من تاريخ'}</span>

            <Input
              dir="ltr"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </label>

          <label className="grid gap-1 text-sm">
            <span className="font-bold">{active === 'hardware' ? 'إلى تاريخ التنفيذ' : 'إلى تاريخ'}</span>

            <Input
              dir="ltr"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          </label>

          {active === 'collections' && (
            <label className="grid gap-1 text-sm">
              <span className="font-bold">الخدمة</span>
              <SearchableStatusSelect
                value={collectionService}
                onValueChange={(value) => { setCollectionService(value); void load(1, startDate, endDate, value); }}
                options={[{ value: '', label: 'كل الخدمات' }, ...(data?.serviceOptions || []).map((value: string) => ({ value, label: value }))]}
              />
            </label>
          )}

          {active === 'sales' && (
            <label className="grid gap-1 text-sm">
              <span className="font-bold">بحث بكود العميل</span>
              <Input
                type="search"
                dir="ltr"
                value={salesCustomerCode}
                onChange={(event) => setSalesCustomerCode(event.target.value)}
                placeholder="كود العميل"
              />
            </label>
          )}

          {active === 'sales' && (
            <label className="grid gap-1 text-sm">
              <span>حالة العقد</span>
              <SearchableStatusSelect
                value={salesWorkflowStatus}
                onValueChange={setSalesWorkflowStatus}
                options={[
                  { value: '', label: 'كل الحالات' },
                  { value: 'PENDING', label: 'قيد الانتظار' },
                  { value: 'UNDER_CHECKING', label: 'قيد المراجعة' },
                  { value: 'UNDER_INSTALLATION', label: 'قيد التركيب' },
                  { value: 'INSTALLED', label: 'تم التركيب' },
                  { value: 'ACTIVATED', label: 'مفعل' },
                  { value: 'DELIVERED', label: 'تم التسليم' },
                  { value: 'REJECTED', label: 'مرفوض' },
                ]}
              />
            </label>
          )}

          {(active === 'units' || active === 'replication') && (
            <label className="grid gap-1 text-sm">
              <span>حالة الطلب</span>
              <SearchableStatusSelect
                value={requestWorkflowStatus}
                onValueChange={setRequestWorkflowStatus}
                options={[
                  { value: '', label: 'كل الحالات' },
                  { value: 'PENDING', label: 'قيد الانتظار' },
                  { value: 'APPROVED', label: 'تمت الموافقة' },
                  { value: 'REJECTED', label: 'مرفوض' },
                ]}
              />
            </label>
          )}

          <Button onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            تحديث
          </Button>

          <Button
            variant="outline"
            onClick={() => void exportToExcel()}
            disabled={loading || exporting || ((active === 'collections' || active === 'sales') ? !data?.pagination?.total : table.exportRows.length === 0)}
            className="bg-emerald-600 font-bold text-white hover:bg-emerald-700"
          >
            <Download className="ml-2 h-4 w-4" />
            تصدير Excel
          </Button>
        </CardContent>
      </Card>

      <Tabs value={active} onValueChange={(value) => setActive(value as ActiveReport)}>
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-5">
          <TabsTrigger value="collections" className="font-bold data-[state=active]:bg-black data-[state=active]:text-white dark:data-[state=active]:bg-white dark:data-[state=active]:text-black">
            <ReceiptText className="ml-2 h-4 w-4 bg" />
            التحصيلات
          </TabsTrigger>

          <TabsTrigger value="units" className="font-bold data-[state=active]:bg-black data-[state=active]:text-white dark:data-[state=active]:bg-white dark:data-[state=active]:text-black">
            <Boxes className="ml-2 h-4 w-4" />
            الوحدات الإضافية
          </TabsTrigger>

          <TabsTrigger value="replication" className="font-bold data-[state=active]:bg-black data-[state=active]:text-white dark:data-[state=active]:bg-white dark:data-[state=active]:text-black">
            <Repeat2 className="ml-2 h-4 w-4" />
           replication خدمة ال
          </TabsTrigger>

          <TabsTrigger value="sales" className="font-bold data-[state=active]:bg-black data-[state=active]:text-white dark:data-[state=active]:bg-white dark:data-[state=active]:text-black">
            <ShoppingCart className="ml-2 h-4 w-4" />
            مبيعات العقود
          </TabsTrigger>
          <TabsTrigger value="hardware" className="font-bold data-[state=active]:bg-black data-[state=active]:text-white dark:data-[state=active]:bg-white dark:data-[state=active]:text-black">
            <Boxes className="ml-2 h-4 w-4" /> تقرير الأجهزة
          </TabsTrigger>
        </TabsList>

        <TabsContent value={active} className="space-y-4">
          {error ? (
            <p className="text-destructive">{error}</p>
          ) : loading ? (
            <p>جارٍ تحميل التقرير…</p>
          ) : (
            <>
              {/* Sales report summary cards are temporarily hidden. */}
              {active !== 'sales' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {metrics.map((metric) => <Metric key={metric.label} {...metric} compact />)}
                </div>
              )}

              {active === 'sales' && (data?.rows || []).some((row: any) => row.legacy_code) && (
                <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">البيانات التاريخية تعرض المبالغ الواردة في التقرير القديم فقط. لم تُنشأ لها فواتير أو إيصالات، وتحتاج حركاتها المالية إلى المراجعة.</p>
              )}

              <ReportTable key={active} {...table} serverPagination={data?.pagination && active === 'collections' ? { ...data.pagination, onPageChange: (page: number) => void load(page, collectionDates.start, collectionDates.end, collectionDates.service) } : data?.pagination && active === 'sales' ? { ...data.pagination, onPageChange: (page: number) => void load(page, salesFilters.start, salesFilters.end, collectionService, salesFilters.status, salesFilters.code) } : undefined} denseColumns={['collections', 'units', 'replication', 'hardware'].includes(active)} />
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SearchableStatusSelect({
  value,
  onValueChange,
  options,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value) || options[0];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-label="الحالة" aria-expanded={open} className="min-w-44 justify-between font-normal">
          <span>{selected?.label}</span>
          <ChevronsUpDown className="mr-2 h-4 w-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="start" className="operational-reports-picker w-[--radix-popover-trigger-width] p-0">
        <Command>
          <CommandInput placeholder="ابحث في الحالات..." />
          <CommandList>
            <CommandEmpty>لا توجد نتائج مطابقة</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value || 'all'}
                  value={`${option.label} ${option.value}`}
                  onSelect={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                >
                  <Check className={`ml-2 h-4 w-4 ${option.value === value ? 'opacity-100' : 'opacity-0'}`} />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function Metric({ label, value, icon, featured = false, helper, breakdown, compact = false }: MetricData & { compact?: boolean }) {
  return (
    <Card className={`${featured ? 'border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card shadow-sm sm:col-span-2' : 'transition-shadow hover:shadow-sm'} ${compact ? 'min-w-0 gap-2 p-4' : ''}`}>
      <CardHeader className={`flex flex-row items-start justify-between gap-3 ${compact ? 'p-0' : 'pb-2'}`}>
        <div className="min-w-0">
          <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
          {helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}
        </div>
        <div className={featured ? `rounded-xl bg-primary ${compact ? 'p-1.5' : 'p-2'} text-primary-foreground` : `rounded-xl bg-muted ${compact ? 'p-1.5' : 'p-2'} text-muted-foreground`}>
          {icon}
        </div>
      </CardHeader>

      <CardContent className={compact ? 'min-w-0 p-0' : undefined}>
        <div className={featured ? (compact ? 'break-words text-2xl font-bold tracking-tight' : 'text-3xl font-bold tracking-tight') : (compact ? 'break-words text-xl font-bold tracking-tight' : 'text-2xl font-bold tracking-tight')}>{value || '0'}</div>
        {breakdown && (
          <div className={`${compact ? 'mt-2 pt-2' : 'mt-3 pt-3'} grid grid-cols-2 gap-2 border-t text-sm`}>
            {breakdown.map((item) => (
              <div key={item.label} className={compact ? 'min-w-0 break-words' : undefined}>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-1 font-semibold">{item.value}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function requestStatusClass(value: string | number) {
  return ({
    'تمت الموافقة': 'bg-emerald-100 text-emerald-800',
    'قيد الانتظار': 'bg-amber-100 text-amber-800',
    'قيد المراجعة': 'bg-sky-100 text-sky-800',
    'قيد التركيب': 'bg-indigo-100 text-indigo-800',
    'تم التركيب': 'bg-blue-100 text-blue-800',
    'مفعل': 'bg-teal-100 text-teal-800',
    'مرفوض': 'bg-red-100 text-red-800',
  } as Record<string, string>)[String(value)] || 'bg-violet-100 text-violet-800';
}

function ReportTable({ headers, rows, denseColumns = false, requestStatusColumn, serverPagination }: ReportTableData & { denseColumns?: boolean; serverPagination?: { page: number; pageSize: number; total: number; onPageChange: (page: number) => void } }) {
  const [page, setPage] = useState(1);
  const pageSize = serverPagination?.pageSize || 10;
  const total = serverPagination?.total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = serverPagination?.page ?? Math.min(page, totalPages);
  const firstRow = (currentPage - 1) * pageSize;
  const visibleRows = serverPagination ? rows : rows.slice(firstRow, firstRow + pageSize);
  const changePage = (next: number) => serverPagination ? serverPagination.onPageChange(next) : setPage(next);

  useEffect(() => {
    setPage(1);
  }, [rows]);

  return (
    <Card className="overflow-hidden">
      <CardContent className="overflow-x-auto p-0">
        <table className={`w-full text-right text-sm ${denseColumns ? 'min-w-[2100px]' : 'min-w-[3250px]'}`}>
          <thead className="bg-muted">
            <tr>
              {headers.map((header) => (
                <th key={header} className={`whitespace-nowrap py-3 font-bold ${denseColumns ? 'px-1.5' : 'px-4'}`}>
                  {header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.length ? (
              visibleRows.map((row, index) => (
                <tr key={index} className="border-t">
                  {row.map((value, cellIndex) => (
                    <td key={cellIndex} className={`whitespace-nowrap py-3 ${denseColumns ? 'px-1.5' : 'px-4'}`}>
                      {cellIndex === requestStatusColumn ? (
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${requestStatusClass(value)}`}>
                          {value || '—'}
                        </span>
                      ) : value || '—'}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={headers.length} className="p-6 text-center text-muted-foreground">
                  لا توجد نتائج مطابقة.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </CardContent>
      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm">
          <span className="text-muted-foreground">
            عرض {firstRow + 1}–{Math.min(firstRow + pageSize, total)} من {total}
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => changePage(currentPage - 1)} disabled={currentPage === 1}>
              السابق
            </Button>
            <span>صفحة {currentPage} من {totalPages}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => changePage(currentPage + 1)} disabled={currentPage === totalPages}>
              التالي
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
