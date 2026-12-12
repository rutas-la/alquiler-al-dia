# Modelo SaaS y precios: Alquiler al Día

## Planes
| Plan | Precio (USD base) | Qué incluye |
|---|---|---|
| Gratis | 0 | 1 inmueble con su contrato, meses y cobros ilimitados, ajustes ICL/IPC/porcentaje, cargos (expensas), recibo por WhatsApp, recordatorios, interés por mora, respaldo en archivo, sin internet |
| Pro mensual | 3,99 USD/mes | Inmuebles ilimitados, recibo en PDF, resumen anual, exportar a Excel (CSV) |
| Pro anual | 24,99 USD/año (−48%) | Lo mismo por 2,08 USD/mes efectivo. Es la opción destacada |

Prueba gratis sugerida: **7 días** en ambos planes (oferta en Google Play).

## Por qué este precio
- Quien alquila 2 o más propiedades cobra cientos de dólares por mes en alquileres: 25 USD al año es menos de lo que cuesta un error de ajuste en un solo mes.
- Las inmobiliarias cobran entre 3% y 6% del alquiler por administrar. La app reemplaza la parte de cuentas y recibos.
- Las calculadoras de ajuste gratis (BCRA, Chequeado, Arquiler) no llevan el historial de cobros, deudas ni recibos. Las apps de administración de propiedades en inglés (TenantCloud, Landlord Studio) cuestan 10 a 30 USD/mes y no manejan ICL, IPC con rezago ni WhatsApp.
- 1 inmueble gratis alcanza para probar en serio. El que tiene 2 o más es justo el que más necesita orden y el que puede pagar.

## Precios locales sugeridos en Google Play
| País | Mensual | Anual |
|---|---|---|
| Argentina | usar la plantilla de Google (inflación) o 3,99 USD convertidos | idem |
| Uruguay | 159 UYU | 990 UYU |
| México | 69 MXN | 449 MXN |
| Colombia | 14.900 COP | 94.900 COP |
| Chile | 3.490 CLP | 21.990 CLP |
| España | 3,99 EUR | 24,99 EUR |
| EE. UU. | 3,99 USD | 24,99 USD |

El mercado principal es Argentina (ICL e IPC). Fuera de Argentina funciona igual con ajuste por porcentaje, IPC/INPC o IRAV cargados a mano.

## Configuración técnica
- Productos de suscripción en Play Console: `alquiler_pro_mensual` y `alquiler_pro_anual` (planes base `mensual` y `anual`). Son los de `src/domain/plan.ts`.
- RevenueCat: entitlement `pro`, offering `default` con paquetes `$rc_monthly` y `$rc_annual`.
- La clave pública de RevenueCat para Android va en `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` (EAS). Es lo único externo que hay que configurar.

## Costos operativos estimados
- Servidores: ninguno (0 USD/mes), todo queda en el teléfono.
- RevenueCat: gratis hasta 2.500 USD/mes de ingresos.
- Google Play: 15% de comisión en suscripciones.
- WhatsApp: sin costo por mensaje (enlaces wa.me).

## Proyección simple
Con 1.000 usuarios activos y 6% a Pro anual (dueños con 2+ inmuebles): 60 × 24,99 × 0,85 ≈ 1.270 USD/año. Con 10.000 activos: ≈ 12.700 USD/año. El crecimiento depende del ASO en español ("ajuste alquiler ICL", "recibo de alquiler", "calcular aumento alquiler") y de que cada recibo enviado por WhatsApp haga conocer la app.
