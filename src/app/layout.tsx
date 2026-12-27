import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://clinica-dental-proyecto.vercel.app"
  ),
  title:
    "Clínica Dental Dr. Diego Martin Miras | Odontología Integral en San Rafael, Mendoza",
  description:
    "Consultorio odontológico en Cardonato 969, San Rafael, Mendoza. Dr. Diego Martin Miras y Dra. Lorena Telesca. Ortodoncia, Implantes Dentales, Estética Dental, Prótesis y Rehabilitación Oral.",
  keywords: [
    "dentista San Rafael",
    "odontólogo San Rafael Mendoza",
    "Dr. Diego Martin Miras",
    "Dra. Lorena Telesca",
    "ortodoncia San Rafael",
    "implantes dentales San Rafael",
    "clínica dental Mendoza",
  ],
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "Clínica Dental Dr. Diego Martin Miras | San Rafael, Mendoza",
    description:
      "Odontología General, Implantes, Ortodoncia, Estética y Rehabilitación Oral en Cardonato 969, San Rafael. Solicitá tu turno online o por WhatsApp.",
    type: "website",
    locale: "es_AR",
    siteName: "Clínica Dental Dr. Diego Martin Miras",
    images: [
      {
        url: "/logo.png",
        width: 512,
        height: 512,
        alt: "Clínica Dental Dr. Diego Martin Miras",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Clínica Dental Dr. Diego Martin Miras | San Rafael, Mendoza",
    description:
      "Atención odontológica personalizada en Cardonato 969, San Rafael. Ortodoncia, Implantes y Rehabilitación.",
    images: ["/logo.png"],
  },
};

const jsonLdDentist = {
  "@context": "https://schema.org",
  "@type": "Dentist",
  name: "Clínica Dental Dr. Diego Martin Miras",
  image: "/logo.png",
  telephone: "+54-260-4365111",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Cardonato 969",
    addressLocality: "San Rafael",
    addressRegion: "Mendoza",
    postalCode: "M5600",
    addressCountry: "AR",
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Thursday"],
      opens: "09:00",
      closes: "13:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Thursday"],
      opens: "17:00",
      closes: "21:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Wednesday", "Friday"],
      opens: "09:00",
      closes: "15:00",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdDentist) }}
        />
        {children}
      </body>
    </html>
  );
}

