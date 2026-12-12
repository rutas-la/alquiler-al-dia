# Alquiler al Día

App Android (Expo / React Native) para dueños particulares que alquilan sus propiedades: inquilinos y contratos, cobros mes a mes con deuda y atraso, ajustes por ICL, IPC, CER, CVS, porcentaje o manual, cargos (expensas), recibos numerados y recordatorios por WhatsApp.

- **100% local:** todo se guarda en SQLite en el teléfono. Sin servidor ni cuentas. Los índices se cargan a mano (con enlaces a BCRA e INDEC).
- **Respaldo:** archivo JSON que el usuario guarda donde quiera, más la copia automática de Android en su propia cuenta de Google. Aviso cada 14 días.
- **Gratis:** 1 inmueble, todo lo demás ilimitado.
- **Pro (Google Play vía RevenueCat, 3,99 USD/mes o 24,99 USD/año):** inmuebles ilimitados, recibo PDF, resumen anual, exportar CSV.
- **Sin costos por mensaje:** WhatsApp con enlaces `wa.me`.

## Desarrollo
```bash
npm install
npm test            # 169 tests: fechas, ajustes, montos en letras, recibos, mensajes, base de datos, respaldo, regresiones de la auditoría y 25 flujos de pantallas
npm run typecheck
npx expo start      # requiere build de desarrollo por los módulos nativos
```

Nota sobre los tests de pantallas: el renderizador de pruebas de expo-router no se puede volver a montar dentro del mismo archivo, así que cada flujo vive en su propio archivo (`__tests__/flow-XX-*.test.tsx`). Jest usa `workerIdleMemoryLimit: "1MB"` (recicla el worker entre archivos) y `forceExit`; sin eso, más de unos 6 flujos en el mismo worker se cuelgan.

## Variables de entorno (EAS → Environment variables)
| Variable | Para qué |
|---|---|
| `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | Clave pública de RevenueCat para Android |

Sin ella la app funciona completa en el plan gratis y la pantalla Pro muestra "disponible pronto".

## Demo web
```bash
npx expo export --platform web && node scripts/build-demo.mjs   # genera demo/index.html (un solo archivo)
```
Usa sql.js y datos de ejemplo (3 inmuebles, uno en dólares). Con `?pro=1` muestra las funciones Pro.

## Publicar
Ver `store/PUBLICAR.md`.

## Estructura
- `src/domain`: lógica pura (fechas y meses, ajustes por índice, mora, montos en letras, recibos, mensajes, exportación, dinero)
- `src/data`: SQLite (migraciones, repositorio serializado) y respaldo/restauración
- `src/app`: pantallas (expo-router)
- `src/services`: SQLite nativo (y sql.js para la demo web), RevenueCat, archivos, datos demo
- `store/`: ficha de Play Store, precios, guía de publicación, capturas y gráficos
- `docs/privacidad.html`: política de privacidad (publicable en GitHub Pages)

- `AUDITORIA.md`: auditoría independiente y cómo se corrigió cada hallazgo
