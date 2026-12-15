import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { sql, lastLine } from "./gov-helpers";

const migration = readFileSync(
  "supabase/migrations/20261216090000_9022_pipeline_indonesia.sql",
  "utf8",
);

describe("pipeline padrão da edição indonésia", () => {
  it("cria nomes indonésios com os mesmos slugs usados pelas automações", () => {
    expect(
      lastLine(
        sql(`
      insert into organizations (slug, display_name, legal_name, status)
      values ('inv-id-pipeline', 'Translation test', 'Translation test', 'active');
      select p.name || '|' || p.slug || '|' || string_agg(s.name, ',' order by s.position)
      from crm_pipelines p join crm_stages s on s.pipeline_id = p.id
      join organizations o on o.id = p.organization_id
      where o.slug = 'inv-id-pipeline' group by p.name, p.slug;
    `),
      ),
    ).toBe(
      "Pesanan|pedidos|Keranjang ditinggalkan,Menunggu pembayaran,Dibayar,Sedang disiapkan,Dikirim,Diterima,Purnajual,Dibatalkan",
    );
  });

  it("atualiza o padrão antigo sem renomear dados personalizados e é idempotente", () => {
    const resultado = sql(`
      insert into organizations (slug, display_name, legal_name, status)
      values ('inv-id-existing', 'Existing test', 'Existing test', 'active');
      update crm_pipelines set name = 'Pedidos' where organization_id = (select id from organizations where slug = 'inv-id-existing');
      update crm_stages set name = case slug when 'pago' then 'Pago' else 'Nama khusus' end
      where organization_id = (select id from organizations where slug = 'inv-id-existing');
      ${migration}
      ${migration}
      select p.name || '|' || string_agg(s.name, ',' order by s.position)
      from crm_pipelines p join crm_stages s on s.pipeline_id = p.id
      join organizations o on o.id = p.organization_id
      where o.slug = 'inv-id-existing' group by p.name;
    `);
    expect(lastLine(resultado)).toBe(
      "Pesanan|Nama khusus,Nama khusus,Dibayar,Nama khusus,Nama khusus,Nama khusus,Nama khusus,Nama khusus",
    );
    sql(
      `update crm_pipelines set name = 'Pipeline khusus' where organization_id = (select id from organizations where slug = 'inv-id-existing'); ${migration}`,
    );
    expect(
      lastLine(
        sql(
          "select p.name from crm_pipelines p join organizations o on o.id = p.organization_id where o.slug = 'inv-id-existing';",
        ),
      ),
    ).toBe("Pipeline khusus");
  });
});
