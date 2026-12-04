-- Anonymous visitors must not call the private role lookup through a SELECT policy.
drop policy "Anyone can view active boosters" on public.booster_profiles;
create policy "Public verified coaches" on public.booster_profiles for select to anon using(is_active and is_verified);
create policy "Signed in coach profiles" on public.booster_profiles for select to authenticated using(is_active or user_id=auth.uid() or has_role(auth.uid(),'admin'));
