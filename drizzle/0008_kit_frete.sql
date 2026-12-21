ALTER TABLE "pagina_vendas_pedidos" ADD COLUMN "produto" text DEFAULT 'programa' NOT NULL;--> statement-breakpoint
ALTER TABLE "pagina_vendas_pedidos" ADD COLUMN "frete_centavos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pagina_vendas_pedidos" ADD CONSTRAINT "pagina_vendas_pedidos_produto_ck" CHECK ("pagina_vendas_pedidos"."produto" in ('programa', 'kit'));