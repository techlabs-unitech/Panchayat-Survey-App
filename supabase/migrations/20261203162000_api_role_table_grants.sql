-- Grant API role table privileges that the later migrations expect.
-- RLS policies still decide which rows each user can access.
grant select, insert, update, delete on table
  public.panchayats,
  public.questions,
  public.surveys,
  public.answers,
  public.admin_panchayat_assignments,
  public.admin_audit_logs
to authenticated, service_role;
