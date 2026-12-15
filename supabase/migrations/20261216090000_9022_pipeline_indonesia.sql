-- manifest: Localize the untouched default sales pipeline and stages for the Indonesian edition, preserving customized names and stable slugs.
CREATE OR REPLACE FUNCTION "public"."fn_seed_default_pipeline_for_org"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
declare
  v_pipeline_id uuid;
  v_position numeric := 1000;
  r record;
begin
  insert into public.crm_pipelines (organization_id, name, slug, is_default, position)
  values (new.id, 'Pesanan', 'pedidos', true, 1000)
  returning id into v_pipeline_id;

  for r in
    select * from (values
      ('Keranjang ditinggalkan',  'carrinho_abandonado',  false, false),
      ('Menunggu pembayaran', 'aguardando_pagamento', false, false),
      ('Dibayar',                 'pago',                 true,  false),
      ('Sedang disiapkan',        'em_separacao',         false, false),
      ('Dikirim',              'enviado',              false, false),
      ('Diterima',             'entregue',             false, false),
      ('Purnajual',           'pos_venda',            false, false),
      ('Dibatalkan',            'cancelado',            false, true)
    ) as t(stage_name, stage_slug, won, lost)
  loop
    insert into public.crm_stages (organization_id, pipeline_id, name, slug, position, is_won, is_lost)
    values (new.id, v_pipeline_id, r.stage_name, r.stage_slug, v_position, r.won, r.lost);
    v_position := v_position + 1000;
  end loop;

  return new;
end$$;

revoke execute on function public.fn_seed_default_pipeline_for_org() from public, anon, authenticated;
grant execute on function public.fn_seed_default_pipeline_for_org() to service_role;

update public.crm_stages s
set name = v.translated
from public.crm_pipelines p, (values
  ('carrinho_abandonado', 'Carrinho abandonado', 'Keranjang ditinggalkan'),
  ('aguardando_pagamento', 'Aguardando pagamento', 'Menunggu pembayaran'),
  ('pago', 'Pago', 'Dibayar'),
  ('em_separacao', 'Em separação', 'Sedang disiapkan'),
  ('enviado', 'Enviado', 'Dikirim'),
  ('entregue', 'Entregue', 'Diterima'),
  ('pos_venda', 'Pós-venda', 'Purnajual'),
  ('cancelado', 'Cancelado', 'Dibatalkan')
) as v(slug, original, translated)
where s.pipeline_id = p.id and s.organization_id = p.organization_id
  and p.is_default and p.slug = 'pedidos'
  and s.slug = v.slug and s.name = v.original;

update public.crm_pipelines set name = 'Pesanan'
where is_default and slug = 'pedidos' and name = 'Pedidos';
