CREATE TABLE "sesion" (
    "id_hash" CHAR(64) NOT NULL,
    "id_usuario" INTEGER,
    "id_organizador" INTEGER,
    "firma_credenciales" CHAR(64) NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "autenticada_en" TIMESTAMP(3) NOT NULL,
    "verificada_en" TIMESTAMP(3) NOT NULL,
    "expira_en" TIMESTAMP(3) NOT NULL,
    "revocada_en" TIMESTAMP(3),
    CONSTRAINT "sesion_pkey" PRIMARY KEY ("id_hash")
);
CREATE INDEX "sesion_id_usuario_revocada_en_idx" ON "sesion"("id_usuario", "revocada_en");
CREATE INDEX "sesion_id_organizador_revocada_en_idx" ON "sesion"("id_organizador", "revocada_en");
CREATE INDEX "sesion_expira_en_idx" ON "sesion"("expira_en");
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_id_organizador_fkey" FOREIGN KEY ("id_organizador") REFERENCES "organizador"("id") ON DELETE CASCADE ON UPDATE CASCADE;
