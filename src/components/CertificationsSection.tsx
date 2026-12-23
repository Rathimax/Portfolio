import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Award, ChevronDown, Calendar, Hash } from "lucide-react";

interface Certification {
  id: number;
  title: string;
  description: string;
  detailedDescription: string;
  image: string;
  issuer: string;
  date: string;
  validUntil: string;
  credentialId: string;
  pdfUrl?: string;
}

interface CertificationsSectionProps {
  certifications?: Certification[];
}

const defaultCertifications: Certification[] = [
  {
    id: 1,
    title:
      "Oracle Cloud Infrastructure 2025 Certified AI Foundations Associate",
    description: "Oracle Cloud Infrastructure AI Foundations certification",
    detailedDescription:
      "This certification validates foundational knowledge of artificial intelligence and machine learning concepts within Oracle Cloud Infrastructure. It demonstrates understanding of AI services, ML workflows, and the ability to implement AI solutions using OCI's comprehensive suite of tools and services.",
    image: "/certifications/Associate.jpeg",
    issuer: "Oracle",
    date: "September 19, 2025",
    validUntil: "September 19, 2027",
    credentialId: "102675121OCI25AICFA",
    pdfUrl: "/certifications/Oracle_AI_foundation_associate.pdf",
  },
  {
    id: 2,
    title:
      "Oracle Cloud Infrastructure 2025 Certified Generative AI Professional",
    description:
      "Oracle Cloud Infrastructure Generative AI Professional certification",
    detailedDescription:
      "This professional-level certification demonstrates advanced expertise in generative AI technologies and their implementation on Oracle Cloud Infrastructure. It validates the ability to design, develop, and deploy generative AI solutions, including large language models, and leverage OCI's advanced AI capabilities for enterprise applications.",
    image: "/certifications/professional.jpg",
    issuer: "Oracle",
    date: "October 03, 2025",
    validUntil: "October 03, 2027",
    credentialId: "102675121OCI25GAIOCP",
    pdfUrl: "/certifications/Oracle_Generative_AI_Professional.pdf",
  },
];

const CertificationsSection: React.FC<CertificationsSectionProps> = ({
  certifications = defaultCertifications,
}) => {
  const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);
  const [expandedCertId, setExpandedCertId] = useState<number | null>(null);

  const toggleExpanded = (certId: number) => {
    setExpandedCertId((prev) => (prev === certId ? null : certId));
  };

  const getShortTitle = (title: string) =>
    title.replace("Oracle Cloud Infrastructure ", "OCI ");

  const getShortDate = (date: string) => {
    const parts = date.replace(",", "").split(" ");
    if (parts.length === 3) {
      return `${parts[0].slice(0, 3)} ${parts[2]}`;
    }
    return date;
  };

  const handleCardClick = (certId: number) => {
    setFlippedCards((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(certId)) {
        newSet.delete(certId);
      } else {
        newSet.add(certId);
      }
      return newSet;
    });
  };

  const handleCardHover = (certId: number) => {
    setHoveredCard(certId);
  };

  const handleCardLeave = (certId: number) => {
    setHoveredCard(null);
    setTimeout(() => {
      setFlippedCards((prev) => {
        const newSet = new Set(prev);
        newSet.delete(certId);
        return newSet;
      });
    }, 50);
  };

  const handleButtonClick = (event: React.MouseEvent) => {
    event.stopPropagation();
  };

  return (
    <section className="pt-12 pb-8 md:py-20 px-4 md:px-8 lg:px-16 bg-transparent text-foreground transition-colors duration-300">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        viewport={{ once: true }}
        className="max-w-7xl mx-auto"
      >
        <div className="text-center mb-10 md:mb-16">
          <h2 className="text-3xl md:text-5xl font-bold mb-3 md:mb-4 text-gray-900 dark:text-white">
            CERTIFICATIONS & BADGES
          </h2>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            Professional certifications and achievements
          </p>
        </div>

        {/* ── Mobile: Sleek Horizontal Compact Glass Cards ── */}
        <div className="md:hidden flex flex-col gap-4 max-w-[420px] mx-auto">
          {certifications.map((cert, index) => {
            const isExpanded = expandedCertId === cert.id;
            return (
              <motion.div
                key={cert.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.08 }}
                viewport={{ once: true }}
                className="overflow-hidden rounded-[24px] border border-white/65 bg-white/30 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/15 dark:bg-zinc-950/35 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              >
                <div className="p-4">
                  {/* Top horizontal row: Badge + Info */}
                  <div className="flex items-center gap-3.5">
                    <div className="relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-2xl bg-black ring-1 ring-coral-adaptive/30 flex items-center justify-center">
                      <img
                        src={cert.image}
                        alt={cert.title}
                        className="h-full w-auto max-w-none object-contain scale-[1.08]"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/65 dark:text-white/65">
                          {cert.issuer}
                        </span>
                        <span className="h-1 w-1 rounded-full bg-coral-adaptive/50" />
                        <span className="text-[10px] font-medium text-foreground/60 dark:text-white/60">
                          {getShortDate(cert.date)}
                        </span>
                      </div>

                      <h3 className="text-[14px] font-bold leading-snug text-foreground line-clamp-2">
                        {getShortTitle(cert.title)}
                      </h3>
                    </div>
                  </div>

                  {/* Action row */}
                  <div className="mt-3.5 flex items-center gap-2">
                    {cert.pdfUrl && (
                      <Button
                        size="sm"
                        className="h-9 flex-1 rounded-full bg-foreground px-4 text-xs font-semibold text-background transition-transform active:scale-95"
                        asChild
                      >
                        <a
                          href={cert.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Award className="mr-1.5 h-3.5 w-3.5" />
                          View Certificate
                        </a>
                      </Button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleExpanded(cert.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-foreground/15 bg-white/45 px-3.5 text-xs font-medium text-foreground backdrop-blur-sm transition-colors hover:bg-white/65 active:scale-95 dark:border-white/15 dark:bg-white/10 dark:hover:bg-white/15"
                    >
                      Details
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-300 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Expandable details drawer */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-foreground/10 dark:border-white/10 px-4 pb-4 pt-3 space-y-3">
                        <p className="text-[11px] font-semibold text-foreground/85 leading-snug">
                          {cert.title}
                        </p>
                        <p className="text-xs leading-relaxed text-foreground/70 dark:text-white/70">
                          {cert.detailedDescription}
                        </p>
                        <div className="grid grid-cols-2 gap-2 pt-0.5 text-[11px]">
                          <div className="rounded-xl border border-foreground/10 bg-white/40 px-2.5 py-2 dark:border-white/10 dark:bg-white/5">
                            <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                              <Calendar className="h-2.5 w-2.5 text-coral-adaptive" />
                              Issued
                            </span>
                            <span className="mt-0.5 block font-medium text-foreground/85">
                              {cert.date}
                            </span>
                          </div>
                          <div className="rounded-xl border border-foreground/10 bg-white/40 px-2.5 py-2 dark:border-white/10 dark:bg-white/5">
                            <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                              <Calendar className="h-2.5 w-2.5 text-coral-adaptive" />
                              Valid Until
                            </span>
                            <span className="mt-0.5 block font-medium text-foreground/85">
                              {cert.validUntil}
                            </span>
                          </div>
                        </div>
                        <div className="rounded-xl border border-coral-adaptive/20 bg-coral-adaptive/10 px-2.5 py-2">
                          <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-coral-adaptive">
                            <Hash className="h-2.5 w-2.5" />
                            Credential ID
                          </span>
                          <span className="mt-0.5 block font-mono text-[11px] font-semibold text-foreground/90 select-all">
                            {cert.credentialId}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>

        {/* ── Desktop: Unchanged original flip cards ── */}
        <div className="hidden md:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {certifications.map((cert) => {
            const isFlipped = flippedCards.has(cert.id);
            return (
              <motion.div
                key={cert.id}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                viewport={{ once: true }}
                whileHover={{ y: -8 }}
                className="h-[400px] perspective-1000"
                onMouseEnter={() => handleCardHover(cert.id)}
                onMouseLeave={() => handleCardLeave(cert.id)}
                onClick={() => handleCardClick(cert.id)}
              >
                <div
                  className={`relative w-full h-full transition-transform duration-500 transform-style-preserve-3d cursor-pointer ${isFlipped ? "rotate-y-180" : ""
                    }`}
                >
                  {/* Front of card */}
                  <Card className="absolute inset-0 w-full h-full flex flex-col overflow-hidden border border-border hover:border-primary/50 transition-all duration-300 backface-hidden bg-background">
                    <div className="h-48 overflow-hidden flex items-center justify-center bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900">
                      <img
                        src={cert.image}
                        alt={cert.title}
                        className={`w-auto h-full object-contain transition-transform duration-300 ${!isFlipped ? "hover:scale-110" : ""
                          }`}
                      />
                    </div>
                    <CardHeader>
                      <CardTitle className="text-base">{cert.title}</CardTitle>
                      <CardDescription>{cert.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-grow">
                      <div className="space-y-2 text-sm">
                        <p className="text-muted-foreground">
                          <span className="font-semibold">Issuer:</span>{" "}
                          {cert.issuer}
                        </p>
                        <p className="text-muted-foreground">
                          <span className="font-semibold">Date:</span>{" "}
                          {cert.date}
                        </p>
                      </div>
                    </CardContent>
                    <CardFooter className="flex justify-between">
                      {cert.pdfUrl && (
                        <Button variant="default" size="sm" asChild>
                          <a
                            href={cert.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={handleButtonClick}
                          >
                            <Award className="mr-2 h-4 w-4" />
                            View Certificate
                          </a>
                        </Button>
                      )}
                    </CardFooter>
                  </Card>

                  {/* Back of card */}
                  <Card className="absolute inset-0 w-full h-full flex flex-col overflow-hidden border border-border hover:border-primary/50 transition-all duration-300 backface-hidden rotate-y-180 bg-background z-10">
                    <CardHeader className="pb-4">
                      <CardTitle className="text-primary text-base">
                        {cert.title}
                      </CardTitle>
                      <CardDescription className="text-sm text-muted-foreground">
                        Certification Details
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex-grow overflow-y-auto">
                      <p className="text-sm leading-relaxed text-foreground/90 mb-4">
                        {cert.detailedDescription}
                      </p>
                      <div className="space-y-2 text-sm">
                        <p className="text-muted-foreground">
                          <span className="font-semibold">Issuer:</span>{" "}
                          {cert.issuer}
                        </p>
                        <p className="text-muted-foreground">
                          <span className="font-semibold">Issued:</span>{" "}
                          {cert.date}
                        </p>
                        <p className="text-muted-foreground">
                          <span className="font-semibold">Valid Until:</span>{" "}
                          {cert.validUntil}
                        </p>
                        <p className="text-muted-foreground">
                          <span className="font-semibold">Credential ID:</span>{" "}
                          {cert.credentialId}
                        </p>
                      </div>
                    </CardContent>
                    <CardFooter className="flex justify-between pt-4">
                      {cert.pdfUrl && (
                        <Button variant="default" size="sm" asChild>
                          <a
                            href={cert.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={handleButtonClick}
                          >
                            <Award className="mr-2 h-4 w-4" />
                            View Certificate
                          </a>
                        </Button>
                      )}
                    </CardFooter>
                  </Card>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </section>
  );
};

export default CertificationsSection;
