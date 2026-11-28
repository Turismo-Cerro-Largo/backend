import "dotenv/config";
import { prisma } from "../src/configuracion/db.js";
import { asignarSlug } from "../src/app/eventos/eventos.repository.js";
try {
 for (const evento of await prisma.evento.findMany({ where: { slug: null }, select: { id: true, titulo: true, slug: true }, orderBy: { id: "asc" } })) await asignarSlug(evento);
 console.log("URLs de eventos actualizadas.");
} finally { await prisma.$disconnect(); }
