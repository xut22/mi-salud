# Mi Salud

App web ligera (PWA) para llevar tu salud: pastillas diarias, citas médicas, exámenes con fotos/PDF, calendario y revisión de interacciones entre medicamentos.

- Sin dependencias ni build: HTML + CSS + JavaScript.
- Funciona sin conexión y se instala en el teléfono como app.
- Los datos se guardan en el dispositivo (IndexedDB) y, **si inicias sesión**, se copian a una base privada en Supabase. Sin sesión, nada se envía a un servidor, salvo los nombres de medicamentos cuando revisas interacciones (consulta a openFDA).

## Probarla en la computadora

```bash
cd "Health APP"
python3 -m http.server 8765
```

Abre http://localhost:8765

## Instalarla en el teléfono

Necesita servirse por **HTTPS** (requisito de las PWA). Opciones gratis: GitHub Pages, Netlify o Cloudflare Pages: sube esta carpeta tal cual.

- **iPhone (Safari):** Compartir → "Agregar a pantalla de inicio".
- **Android (Chrome):** menú ⋮ → "Instalar app".

> Los datos viven en el navegador del dispositivo donde la usas. Para pasarlos a otro dispositivo: Ficha → Exportar respaldo → Importar respaldo.

## Funciones

| Sección | Qué hace |
|---|---|
| **Hoy** | Tomas del día con check, días anteriores (ver y corregir), medicamentos "según necesidad", alertas (pocas pastillas, resultados pendientes, respaldo), próximos eventos y % de cumplimiento de 7 días. |
| **Pastillas** | Nombre, dosis, horarios, días, fechas inicio/fin, recetada o no (doctor y cita), inventario con aviso de reabastecer, notas. **Historial**: buscar por pastilla, cuándo se tomó, por cuánto tiempo y % de cumplimiento. |
| **Citas** | Doctor, especialidad, fecha, lugar, preguntas para el doctor, resumen, indicaciones, próximos pasos, adjuntos, pastillas y exámenes ordenados en la cita. **Doctores**: catálogo que llena especialidad y lugar al crear una cita. |
| **Exámenes** | Estado (programado / esperando / con resultados), resultados en texto, fotos y PDF (las fotos se comprimen). |
| **Calendario** | Vista mensual con citas y exámenes; exporta a tu calendario (.ics) con alarmas, incluso recordatorios diarios de pastillas. |
| **Interacciones** | Compara tus medicamentos activos con las etiquetas oficiales de la FDA (openFDA): menciones directas, misma clase terapéutica y principio activo duplicado. |
| **Ficha** (ícono de persona) | Alergias, tipo de sangre, condiciones, contacto de emergencia, seguro; resumen imprimible para el doctor; respaldo; notificaciones. |

## Archivos

```
index.html            Estructura
css/styles.css        Estilos (claro/oscuro automático)
js/app.js             Vistas, formularios y lógica
js/db.js              Almacenamiento local (IndexedDB)
js/sync.js            Copia en la nube (Supabase), opcional
supabase.sql          Tabla, reglas y bucket que usa la nube
js/interactions.js    Revisión de interacciones (openFDA)
sw.js                 Modo sin conexión (sube VERSION al cambiar archivos)
manifest.webmanifest  Datos para instalar la app
```

## Aviso

La revisión de interacciones es orientativa y no reemplaza a un médico o farmacéutico.
