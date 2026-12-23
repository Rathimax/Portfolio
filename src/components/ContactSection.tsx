import React, { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "./ui/button";
import { ContactFormModal } from "./ContactFormModal";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import { Github, Instagram, Linkedin, Globe, FileText, Mail } from "lucide-react";

interface SocialLinkProps {
  href: string;
  icon: React.ReactNode;
  label: string;
}

const SocialLink = ({ href, icon, label }: SocialLinkProps) => {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center w-12 h-12 rounded-full bg-background border border-border hover:border-primary transition-colors duration-300"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
          >
            {icon}
          </motion.a>
        </TooltipTrigger>
        <TooltipContent>
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

const ContactSection = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const socialLinks = [
    {
      href: "https://www.linkedin.com/in/abhayrajrathi/",
      icon: <Linkedin className="w-5 h-5 text-foreground" />,
      label: "LinkedIn",
    },
    {
      href: "https://www.instagram.com/rathiabhayraj/",
      icon: <Instagram className="w-5 h-5 text-foreground" />,
      label: "Instagram",
    },
    {
      href: "https://abhayportfolio-mauve.vercel.app",
      icon: <Globe className="w-5 h-5 text-foreground" />,
      label: "Portfolio",
    },
    {
      href: "https://github.com/Rathimax",
      icon: <Github className="w-5 h-5 text-foreground" />,
      label: "GitHub",
    },
  ];

  return (
    <section
      id="contact"
      className="pt-8 md:pt-20 pb-5 sm:pb-8 px-4 md:px-8 lg:px-16 bg-transparent"
    >
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
          className="text-center mb-6 sm:mb-12"
        >
          <h2 className="text-3xl md:text-5xl font-bold mb-3 sm:mb-4 text-gray-900 dark:text-white">
            FIND ME ON
          </h2>
          <p className="text-base md:text-lg text-muted-foreground mb-6 sm:mb-8">
            Feel free to connect with me
          </p>

          <div className="flex flex-wrap justify-center gap-5 sm:gap-6 mb-6 sm:mb-12">
            {socialLinks.map((link, index) => (
              <SocialLink
                key={index}
                href={link.href}
                icon={link.icon}
                label={link.label}
              />
            ))}
          </div>

          <div className="mt-8 sm:mt-12 flex flex-nowrap sm:flex-wrap justify-center gap-2.5 sm:gap-6 max-w-[420px] sm:max-w-none mx-auto">
            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex-1 sm:flex-none min-w-0 sm:inline-block"
            >
              <Button
                className="w-full sm:w-auto justify-center bg-primary hover:bg-primary/90 text-primary-foreground px-3 sm:px-6 md:px-8 py-3 sm:py-4 md:py-6 h-auto text-xs sm:text-base md:text-lg font-medium flex items-center gap-1.5 sm:gap-2 whitespace-nowrap"
                onClick={() => {
                  window.open("/Resume_Abhay_Raj_Rathi.pdf", "_blank");
                }}
              >
                <FileText className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                Download Resume
              </Button>
            </motion.div>

            <motion.div
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex-1 sm:flex-none min-w-0 sm:inline-block"
            >
              <Button
                variant="outline"
                className="w-full sm:w-auto justify-center border-primary text-primary hover:bg-primary/10 px-3 sm:px-6 md:px-8 py-3 sm:py-4 md:py-6 h-auto text-xs sm:text-base md:text-lg font-medium flex items-center gap-1.5 sm:gap-2 bg-transparent whitespace-nowrap"
                onClick={() => setIsModalOpen(true)}
              >
                <Mail className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                Email / Contact Me
              </Button>
            </motion.div>
          </div>
        </motion.div>

        <div className="mt-8 sm:mt-20 border-t border-border pt-5 sm:pt-8">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center"
          >
            <div>
              <div className="inline-block bg-muted text-muted-foreground px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-base rounded-md">
                <span className="font-semibold">Blogs</span> — Coming Soon
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <ContactFormModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
    </section>
  );
};

export default ContactSection;
