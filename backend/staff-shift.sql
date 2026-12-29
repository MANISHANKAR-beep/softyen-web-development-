-- Expose the pickup name in staff orders. Only the login service receives the role.
begin;
do $migration$
declare
 team text:=pg_get_functiondef('softyen.team_access(text,text)'::regprocedure);
 signin text:=pg_get_functiondef('public.softyen_login_attempt(text,uuid)'::regprocedure);
 phone text:=$p$'phone',receipt->'phone',$p$;
 identity_field text:=$p$'email',u.email,'id',u.id$p$;
begin
 if array_length(string_to_array(team,phone),1)<>2 or
    array_length(string_to_array(signin,identity_field),1)<>2 then
   raise exception 'Review installed account functions before updating';
 end if;
 execute replace(team,phone,phone||$p$'name',receipt->'name',$p$);
 execute replace(signin,identity_field,identity_field||$p$,'role',r.access_role$p$);
end $migration$;
commit;
