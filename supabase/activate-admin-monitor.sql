-- Run separately after deploying the protected notification-email worker.
-- Existing cv-transactional-mail remains responsible for regular delivery.
do $$
begin
  if to_regprocedure('cv_delivery.notify_customers(boolean)') is null
    or to_regprocedure('extensions.http_get(character varying)') is null
    or not exists(select from cron.job where jobname='cv-transactional-mail' and active)
    then raise exception 'Install the private delivery worker and HTTP extension first'; end if;
  if exists(select from cron.job where jobname='cv-uptime-monitor' and command <> 'select public.run_admin_monitor();')
    then raise exception 'Unexpected monitor command'; end if;
  perform cron.schedule('cv-uptime-monitor','*/2 * * * *','select public.run_admin_monitor();');
end $$;
