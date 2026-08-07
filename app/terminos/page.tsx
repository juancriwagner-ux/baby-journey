import type { Metadata } from 'next';
import { LegalPage } from '@/lib/legal';
import { SITE } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Términos de uso',
  description: 'Condiciones de uso de Primerizos.',
  alternates: { canonical: `${SITE.url}/terminos` },
};

export default function TerminosPage() {
  return (
    <LegalPage title="Términos de uso" updated="agosto de 2026">
      <section>
        <h2>Primerizos no da consejo médico</h2>
        <p>
          La app es una herramienta de registro personal. Las listas, los calendarios de
          vacunación, los percentiles de crecimiento y los rangos de hitos son
          referenciales y de origen público. No constituyen diagnóstico, tratamiento ni
          recomendación médica, y no reemplazan el criterio de tu pediatra. Ante cualquier
          duda sobre la salud de tu hijo, consulta a un profesional.
        </p>
      </section>

      <section>
        <h2>Sobre los percentiles</h2>
        <p>
          Las curvas usan los Patrones de Crecimiento Infantil de la Organización Mundial
          de la Salud. Son una referencia poblacional: un percentil alto o bajo no es por
          sí solo un problema, y quien debe interpretarlo es el pediatra que conoce el caso.
        </p>
      </section>

      <section>
        <h2>Sobre el calendario de vacunas</h2>
        <p>
          Reproducimos los esquemas oficiales de cada país, pero cambian y varían por
          región. Confirma siempre las fechas y las dosis en tu centro de salud.
        </p>
      </section>

      <section>
        <h2>Tu cuenta</h2>
        <ul>
          <li>Eres responsable de lo que subes y de a quién invitas a tu cuenta.</li>
          <li>No subas fotos de menores sobre los que no tengas responsabilidad legal.</li>
          <li>Puedes cerrar tu cuenta cuando quieras.</li>
        </ul>
      </section>

      <section>
        <h2>Premium</h2>
        <p>
          La suscripción se cobra mediante Mercado Pago y se renueva automáticamente hasta
          que la canceles desde tu cuenta de Mercado Pago. Al cancelar mantienes el acceso
          hasta el final del período ya pagado. Los precios pueden cambiar con aviso previo.
        </p>
      </section>

      <section>
        <h2>Disponibilidad</h2>
        <p>
          Hacemos lo posible por mantener el servicio funcionando, pero no garantizamos
          disponibilidad ininterrumpida. Descarga tu álbum en PDF si quieres una copia
          que no dependa de nosotros.
        </p>
      </section>
    </LegalPage>
  );
}
