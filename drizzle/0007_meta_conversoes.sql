ALTER TABLE "pagina_vendas_pedidos" ADD COLUMN "meta_consentimento_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pagina_vendas_pedidos" ADD COLUMN "meta_dados" jsonb;--> statement-breakpoint
ALTER TABLE "pagina_vendas_pedidos" ADD COLUMN "meta_compra_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pagina_vendas_pedidos" ADD COLUMN "meta_tentativas" integer DEFAULT 0 NOT NULL;