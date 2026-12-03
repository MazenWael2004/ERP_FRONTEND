import { useEffect, useState } from 'react';
import { api } from 'src/shared/api/axios';
import { Card, CardContent } from 'src/components/ui/card';

const formatMonth = (value: string | null | undefined) => {
  const match = value?.match(/^(\d{4})-(\d{2})/);
  return match ? `${match[2]}/${match[1]}` : '—';
};

export default function AssignedContracts() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api
      .get('/contract-workflow/my-target-contracts')
      .then((response) => {
        if (!Array.isArray(response.data?.data)) throw new Error('Invalid response');
        if (active) setRows(response.data.data);
      })
      .catch(() => {
        if (active) setError('تعذر تحميل العقود المعينة.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <main dir="rtl" className="space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold">العقود المعينة</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          العقود المفعلة المعينة لمندوبي الدعم الفني.
        </p>
      </div>
      <Card>
        <CardContent className="p-4">
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-max min-w-full whitespace-nowrap text-right text-sm">
              <thead className="bg-muted/50">
                <tr>
                  {[
                    'رقم العقد',
                    'كود العميل',
                    'العميل',
                    'الفرع',
                    'المحافظة',
                    'المركز أو القسم',
                    'نوع الاشتراك',
                    'سعر الاشتراك',
                    'الشهر المطلوب تحصيله',
                    'آخر شهر مسدد',
                    'اسم البرنامج',
                    'تاريخ العقد',
                    'تاريخ التفعيل',
                    'مندوب الدعم الفني',
                    'تاريخ التسليم',
                  ].map((heading) => (
                    <th className="p-3" key={heading}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading || error || !rows.length ? (
                  <tr>
                    <td colSpan={15} className="p-8 text-center text-muted-foreground">
                      {loading ? 'جاري التحميل...' : error || 'لا توجد عقود معينة.'}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr className="border-t" key={row.id}>
                      <td className="p-3">{row.id}</td>
                      <td className="p-3">{row.customer_code || '—'}</td>
                      <td className="p-3">{row.customer_name_ar}</td>
                      <td className="p-3">{row.zone_name_ar || '—'}</td>
                      <td className="p-3">{row.governorate_name_ar || '—'}</td>
                      <td className="p-3">{row.district_name_ar || '—'}</td>
                      <td className="p-3">{row.plan_name_ar || '—'}</td>
                      <td className="p-3">
                        {row.subscription_price != null
                          ? Number(row.subscription_price).toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          : '—'}
                      </td>
                      <td className="p-3">{formatMonth(row.next_subscription_due_date)}</td>
                      <td className="p-3">{formatMonth(row.last_paid_month)}</td>
                      <td className="p-3">{row.program_name_ar || '—'}</td>
                      <td className="p-3">
                        {row.contract_date
                          ? new Date(row.contract_date).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                      <td className="p-3">
                        {row.activated_at
                          ? new Date(row.activated_at).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                      <td className="p-3">{row.representative_name || '—'}</td>
                      <td className="p-3">
                        {row.target_assigned_at
                          ? new Date(row.target_assigned_at).toLocaleDateString('en-GB')
                          : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
