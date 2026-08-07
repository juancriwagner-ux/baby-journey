import type { Metadata } from 'next';
import { LegalPage } from '@/lib/legal';
import { SITE } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Política de privacidad',
  description: 'Cómo Primerizos trata los datos de tu familia y las fotos de tu bebé.',
  alternates: { canonical: `${SITE.url}/privacidad` },
};

export default function PrivacidadPage() {
  return (
    <LegalPage title="Política de privacidad" updated="agosto de 2026">
      <section>
        <h2>Lo importante, primero</h2>
        <p>
          Las fotos de tu bebé se guardan en almacenamiento privado y solo son accesibles
          para ti y para la persona que invites a tu cuenta. No son públicas, no las
          indexamos y no las usamos para entrenar ningún modelo. No vendemos datos a
          terceros ni compartimos información identificable con anunciantes.
        </p>
      </section>

      <section>
        <h2>Qué datos guardamos</h2>
        <ul>
          <li>Tu correo y nombre, que vienen de tu cuenta de Google o del registro.</li>
          <li>Los datos de tu hijo o hija: nombre, fecha de nacimiento y sexo.</li>
          <li>Lo que anotas: lista de esenciales, visitas al doctor, peso, talla, vacunas e hitos.</li>
          <li>Las fotos que subes al álbum.</li>
          <li>Datos de uso agregados, para saber qué partes de la app sirven y cuáles no.</li>
        </ul>
      </section>

      <section>
        <h2>Por qué guardamos datos de salud</h2>
        <p>
          El peso, la talla, las vacunas y las visitas médicas son datos de salud de un
          menor y reciben trato especial: viajan cifrados, se almacenan aislados por
          familia mediante políticas a nivel de fila en la base de datos, y ninguna otra
          cuenta puede consultarlos. Los usamos únicamente para mostrártelos a ti.
        </p>
      </section>

      <section>
        <h2>Con quién los compartimos</h2>
        <ul>
          <li>Supabase, que provee la base de datos y el almacenamiento.</li>
          <li>Vercel, que aloja la aplicación.</li>
          <li>Mercado Pago, si contratas Premium. No recibimos ni guardamos tu tarjeta.</li>
          <li>Anthropic, solo si usas la lista personalizada, y solo con los datos del formulario (presupuesto, estación, vivienda). No enviamos el nombre de tu hijo, sus datos de salud ni sus fotos.</li>
        </ul>
      </section>

      <section>
        <h2>Tus derechos</h2>
        <p>
          Puedes exportar o eliminar tus datos cuando quieras. Al eliminar la cuenta se
          borran las fotos del almacenamiento y todos los registros asociados, sin copia
          de respaldo recuperable. Escríbenos a hola@primerizos.app.
        </p>
      </section>

      <section>
        <h2>Menores</h2>
        <p>
          La cuenta la crea y controla una persona adulta. Los datos del menor los aporta
          su madre, padre o tutor legal, que puede eliminarlos en cualquier momento.
        </p>
      </section>
    </LegalPage>
  );
}
