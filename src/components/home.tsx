import React from "react";
import { motion } from "framer-motion";
import HeroSection from "./HeroSection";
import AboutSection from "./AboutSection";
import RadialProjectsSection from "./RadialProjectsSection";
import CertificationsSection from "./CertificationsSection";
import ContactSection from "./ContactSection";

const Home = () => {
  return (
    <div className="min-h-screen bg-cloud-dancer dark:bg-black text-black dark:text-white transition-colors duration-300 dotted-background">
      {/* Hero Section */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
      >
        <HeroSection />
      </motion.div>

      {/* About Section */}
      <motion.div
        id="about"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay: 0.2 }}
      >
        <AboutSection />
      </motion.div>

      {/* Projects Section */}
      <RadialProjectsSection />

      {/* Certifications Section */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay: 0.2 }}
      >
        <CertificationsSection />
      </motion.div>

      {/* Contact Section */}
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay: 0.2 }}
      >
        <ContactSection />
      </motion.div>

      {/* Footer */}
      <footer className="py-4 sm:py-8 text-center text-xs sm:text-sm space-y-0.5 sm:space-y-0 text-coral-adaptive border-t border-gray-200 dark:border-gray-800 transition-colors duration-300">
        <p>Designed and Developed by ABHAY RAJ RATHI</p>
        <p>Copyright © 2025 ARR</p>
      </footer>
    </div>
  );
};

export default Home;
