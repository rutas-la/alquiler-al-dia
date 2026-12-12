# Modelo SaaS y precios: Dulce Cuenta

## Planes
| Plan | Precio (USD base) | Qué incluye |
|---|---|---|
| Gratis | 0 | Hasta 5 recetas, ingredientes y pedidos ilimitados, costos completos, precio sugerido, señas, WhatsApp, ganancia del mes actual, respaldo en archivo, sin internet |
| Pro mensual | 2,99 USD/mes | Recetas ilimitadas, lista de compras automática, presupuesto en PDF, ganancias de meses anteriores, exportar a Excel |
| Pro anual | 19,99 USD/año (−44%) | Lo mismo por 1,67 USD/mes efectivo. Es la opción destacada |

Prueba gratis sugerida: **7 días** en ambos planes. Se configura como "oferta" en Google Play.

## Por qué este precio
- La competencia en inglés (CakeCost, BakeCost, Cake Boss) cobra entre 4 y 10 USD/mes y casi no tiene versión en español con WhatsApp y señas.
- Las planillas de Excel de costeo en Hotmart se venden a 5–15 USD de pago único: la gente ya paga por resolver esto.
- 5 recetas gratis alcanzan para probar en serio. Una repostera que vende de verdad tiene entre 10 y 30 productos, así que choca con el límite justo cuando la app ya le sirve.
- Una sola torta bien cobrada (o un aumento de precio a tiempo) paga el año entero.

## Precios locales sugeridos en Google Play
| País | Mensual | Anual |
|---|---|---|
| México | 49 MXN | 349 MXN |
| Colombia | 9.900 COP | 69.900 COP |
| Argentina | usar la plantilla de Google (inflación) | idem |
| Chile | 2.490 CLP | 16.990 CLP |
| Perú | 9,90 PEN | 69,90 PEN |
| España | 2,99 EUR | 19,99 EUR |
| EE. UU. | 2,99 USD | 19,99 USD |

## Configuración técnica
- Productos de suscripción en Play Console: `dulce_pro_mensual` y `dulce_pro_anual` (planes base `mensual` y `anual`). Son los de `src/domain/plan.ts`.
- RevenueCat: entitlement `pro`, offering `default` con paquetes `$rc_monthly` y `$rc_annual`.
- La clave pública de RevenueCat para Android va en `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (EAS). Es lo único externo que hay que configurar.

## Costos operativos estimados
- Servidores: ninguno (0 USD/mes), porque todo queda en el teléfono.
- RevenueCat: gratis hasta 2.500 USD/mes de ingresos.
- Google Play: 15% de comisión en suscripciones.
- WhatsApp: sin costo por mensaje (se usan enlaces wa.me).

## Proyección simple
Con 1.000 usuarias activas y 4% de conversión a Pro anual: 40 × 19,99 × 0,85 ≈ 680 USD/año. Con 10.000 activas: ≈ 6.800 USD/año. El crecimiento depende de dos cosas: el ASO en español ("costos repostería", "calcular precio torta") y que cada presupuesto enviado por WhatsApp haga conocer la app.
