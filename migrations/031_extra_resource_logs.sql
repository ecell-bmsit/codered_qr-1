-- Run after 030. Counts items handed to people who are not registered (the "+1" button).
BEGIN;

CREATE TABLE IF NOT EXISTS public.extra_resource_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES public.resources(id),
  scanner_id UUID NOT NULL REFERENCES public.volunteers(id),
  request_id UUID NOT NULL UNIQUE,
  event_id UUID REFERENCES public.events(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS extra_resource_logs_resource_idx
  ON public.extra_resource_logs(resource_id, created_at DESC);

ALTER TABLE public.extra_resource_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.extra_resource_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.extra_resource_logs TO service_role;

-- The row lock keeps stock correct when several desks issue at once.
CREATE OR REPLACE FUNCTION public.issue_extra_resource(
  p_resource_id UUID, p_event_id UUID, p_scanner_id UUID, p_request_id UUID
) RETURNS JSONB LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_resource resources%ROWTYPE;
BEGIN
  SELECT * INTO v_resource FROM resources
    WHERE id = p_resource_id AND (p_event_id IS NULL OR event_id = p_event_id) FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'not_found'); END IF;
  IF EXISTS (SELECT 1 FROM extra_resource_logs WHERE request_id = p_request_id) THEN
    RETURN jsonb_build_object('status', 'duplicate', 'name', v_resource.name);
  END IF;
  IF v_resource.distributed_quantity >= v_resource.total_quantity THEN
    RETURN jsonb_build_object('status', 'out_of_stock', 'name', v_resource.name);
  END IF;
  INSERT INTO extra_resource_logs(resource_id, scanner_id, request_id, event_id)
    VALUES (p_resource_id, p_scanner_id, p_request_id, v_resource.event_id);
  UPDATE resources SET distributed_quantity = distributed_quantity + 1 WHERE id = p_resource_id;
  RETURN jsonb_build_object('status', 'issued', 'name', v_resource.name);
END;
$$;

REVOKE ALL ON FUNCTION public.issue_extra_resource(UUID,UUID,UUID,UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_extra_resource(UUID,UUID,UUID,UUID) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
