CREATE OR REPLACE FUNCTION public.update_entity_on_note_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  is_dismiss boolean := NEW.note_type IN ('Skipped', 'No Follow-Up Needed', 'Exchange');
BEGIN
  IF NEW.entity_type = 'Customer' AND NEW.customer_id IS NOT NULL THEN
    UPDATE public.customers
    SET last_contacted = CASE WHEN is_dismiss THEN last_contacted ELSE NEW.note_date END,
        next_follow_up_date = COALESCE(NEW.next_follow_up_date, next_follow_up_date),
        updated_at = now()
    WHERE id = NEW.customer_id;
  ELSIF NEW.entity_type = 'Prospect' AND NEW.prospect_id IS NOT NULL THEN
    UPDATE public.prospects
    SET last_contact_date = CASE WHEN is_dismiss THEN last_contact_date ELSE NEW.note_date END,
        next_follow_up_date = COALESCE(NEW.next_follow_up_date, next_follow_up_date),
        updated_at = now()
    WHERE id = NEW.prospect_id;
  END IF;
  RETURN NEW;
END;
$function$;