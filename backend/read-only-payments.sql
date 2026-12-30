-- Apply after collect-payment.sql and payment-corrections.sql.
-- Owners and staff both use authenticated for dashboard requests.
revoke execute on function public.collect_softyen_payment(uuid,text)
 from public, anon, authenticated;
revoke execute on function public.correct_softyen_payment(uuid,text,text)
 from public, anon, authenticated;
