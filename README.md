# Dulce Cuenta

App Android (Expo / React Native) para reposteras y reposteros que venden desde casa: costo real de cada receta, precio sugerido con ganancia, pedidos con seña y saldo, y presupuestos por WhatsApp.

- **100% local:** todo se guarda en SQLite en el teléfono. Sin servidor ni cuentas.
- **Respaldo:** archivo JSON que el usuario guarda donde quiera, más la copia automática de Android en su propia cuenta de Google.
- **Gratis:** hasta 5 recetas, pedidos ilimitados.
- **Pro (Google Play vía RevenueCat, 2,99 USD/mes o 19,99 USD/año):** recetas ilimitadas, lista de compras, presupuesto PDF, historial de ganancias, exportar CSV.
- **Sin costos por mensaje:** WhatsApp con enlaces `wa.me`.

## Desarrollo
```bash
npm install
npm test            # 286 tests: unidades, costos, pedidos, mensajes, base de datos, respaldo y 20 flujos de pantallas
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
Usa sql.js y datos de ejemplo ("Dulces de Lu"). Con `?pro=1` muestra las funciones Pro.

## Publicar
Ver `store/PUBLICAR.md`.

## Estructura
- `src/domain`: lógica pura (unidades y densidad, costeo, pedidos, mensajes, exportación, dinero, fechas)
- `src/data`: SQLite (migraciones, repositorio serializado) y respaldo/restauración
- `src/app`: pantallas (expo-router)
- `src/services`: SQLite nativo (y sql.js para la demo web), RevenueCat, archivos, datos demo
- `store/`: ficha de Play Store, precios, guía de publicación, capturas y gráficos
- `docs/privacidad.html`: política de privacidad (publicable en GitHub Pages)
