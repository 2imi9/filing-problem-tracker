-- Court Filing Analytics, migration 4: let the OCR-intake confirm step insert a flag.
--
-- T-01 already added 'ocr_intake' to app_sources() (migration 1), so filing_flags_source_known and
-- filing_flags_import_shape already accept it: non-import rows, ocr_intake included, must have no
-- batch and no reason, same as a clerk-entered flag. What migration 3 (access_rules) did not do is let
-- an insert actually use that source: filing_flags_insert's own check still names only 'clerk' and
-- 'import'. This migration re-creates that one check to add 'ocr_intake', with everything else about it
-- unchanged (same author-is-caller rule, same per-county rule, same batch rule).
--
-- A policy cannot be altered in place, only dropped and re-created, so this redefines the whole policy
-- rather than adding a second one: two insert policies for the same role would be OR'd together, which
-- would make it harder to see the one rule actually in force.

drop policy filing_flags_insert on public.filing_flags;

create policy filing_flags_insert on public.filing_flags for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and source in ('clerk', 'import', 'ocr_intake')
    and (
      (select public.app_role()) = 'admin'
      or ((select public.app_role()) = 'clerk' and county = (select public.app_county()))
    )
    and (
      batch_id is null
      or exists (
        select 1 from public.import_batches b
        where b.id = filing_flags.batch_id and b.created_by = (select auth.uid())
      )
    )
  );
