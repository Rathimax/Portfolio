import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Code2, Palette, Server, Cpu } from "lucide-react";
import {
  DEFAULT_PROFILE_PHOTO,
  ProfilePhotoState,
  subscribeProfilePhoto,
} from "@/lib/profileService";

interface Skill {
  name: string;
  logo?: string;
  icon?: React.ReactNode;
  imageClassName?: string;
}

const AboutSection = () => {
  const [profilePhoto, setProfilePhoto] = useState<ProfilePhotoState>({
    photoUrl: DEFAULT_PROFILE_PHOTO,
    isCustom: false,
  });

  useEffect(() => {
    const unsubscribe = subscribeProfilePhoto((state) => {
      setProfilePhoto(state);
    });
    return () => unsubscribe();
  }, []);


  const technicalSkills: Skill[] = [
    {
      name: "C++",
      logo: "/images/skills/cpp.png",
    },
    {
      name: "Python",
      logo: "/images/skills/python.png",
    },
    {
      name: "JavaScript",
      logo: "/images/skills/javascript.png",
    },
    {
      name: "React",
      logo: "/images/skills/react.png",
    },
    {
      name: "Git",
      logo: "/images/skills/git.png",
    },
    {
      name: "GitHub",
      logo: "/images/skills/github.png",
    },
    {
      name: "Swift",
      logo: "/images/skills/swift.png",
    },
    {
      name: "Next.js",
      logo: "/images/skills/Next.js.png",
    },
    {
      name: "TypeScript",
      logo: "/images/skills/TypeScript.png",
    },
  ];

  const backendSkills: Skill[] = [
    {
      name: "Node.js",
      logo: "/images/skills/Node.js.png",
    },
    {
      name: "Express.js",
      logo: "/images/skills/Express.js.png",
    },
    {
      name: "Firebase",
      logo: "/images/skills/Firebase.png",
    },
    {
      name: "MongoDB",
      logo: "/images/skills/MongoDB.png",
    },
  ];

  const creativeSkills: Skill[] = [
    {
      name: "3D Modeling",
      logo: "/images/skills/blender.png",
    },
    {
      name: "UI Design",
      logo: "/images/skills/ui-design.png",
    },
  ];

  const aiWorkflowSkills: Skill[] = [
    {
      name: "Agentic AI",
      logo: "/images/skills/agentic-ai.png",
      imageClassName: "scale-[1.4]",
    },
    {
      name: "Antigravity",
      logo: "/images/skills/antigravity.svg",
    },
    {
      name: "Codex",
      logo: "/images/skills/codex.svg",
    },
  ];

  return (
    <section
      id="about"
      className="py-12 md:py-20 bg-transparent text-black dark:text-white md:min-h-screen flex flex-col justify-center transition-colors duration-300"
    >
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          viewport={{ once: true }}
          className="mb-8 md:mb-12 text-center"
        >
          <h2 className="text-3xl md:text-5xl font-bold mb-4 tracking-tight">
            LET ME INTRODUCE MYSELF
          </h2>
          <div className="w-20 h-1 bg-coral-adaptive mx-auto rounded-full"></div>
        </motion.div>

        {/* ── Mobile (< md): Avatar First + Frosted Glass Expandable Bio ── */}
        <div className="md:hidden max-w-[420px] mx-auto flex flex-col items-center">
          {/* Profile Avatar */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="relative mb-5"
          >
            <div className="absolute inset-0 bg-coral rounded-full blur-md opacity-25 -translate-x-2 translate-y-2" />
            <div className="relative border-[3px] border-coral-adaptive rounded-full overflow-hidden w-36 h-36 bg-black">
              <img
                src={profilePhoto.photoUrl}
                alt="Abhay Raj Rathi"
                className={
                  profilePhoto.isCustom
                    ? "w-full h-full object-cover"
                    : "w-full h-full object-cover scale-[1.3] -translate-x-[10%] translate-y-[2%]"
                }
              />
            </div>
            <div className="absolute -bottom-2 -right-2 bg-cloud-dancer dark:bg-black px-2 py-1 rounded-full border-2 border-coral-adaptive transition-colors duration-300">
              <span className="text-coral-adaptive text-xs font-bold">ARR</span>
            </div>
          </motion.div>

          {/* Focus Pills */}
          <div className="mb-5 flex flex-wrap items-center justify-center gap-1.5">
            {["Full-Stack", "AI & RAG", "iOS / SwiftUI"].map((pill) => (
              <span
                key={pill}
                className="rounded-full border border-coral-adaptive/25 bg-coral-adaptive/10 px-3 py-1 text-[10px] font-semibold tracking-wide text-coral-adaptive"
              >
                {pill}
              </span>
            ))}
          </div>

          {/* Frosted Glass Bio Card (always expanded) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="w-full rounded-[24px] border border-white/65 bg-white/30 p-5 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/15 dark:bg-zinc-950/35 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="space-y-3.5 text-[13.5px] leading-relaxed text-foreground/80 dark:text-white/80">
              <p className="text-foreground/85 dark:text-white/85">
                I am a passionate software engineer specializing in{" "}
                <span className="font-semibold text-foreground dark:text-white">full-stack development</span>,{" "}
                <span className="font-semibold text-foreground dark:text-white">AI integrations</span>, and crafting{" "}
                <span className="font-semibold text-coral-adaptive">interactive digital experiences</span>. Over the years, my work has evolved from foundational programming to architecting{" "}
                <span className="font-semibold text-foreground dark:text-white">production-ready applications</span>.
              </p>
              <p>
                My technical expertise spans modern web technologies like{" "}
                <span className="font-semibold text-foreground dark:text-white">Next.js</span>,{" "}
                <span className="font-semibold text-foreground dark:text-white">React</span>, and{" "}
                <span className="font-semibold text-foreground dark:text-white">Node.js</span>, alongside robust backend ecosystems like{" "}
                <span className="font-semibold text-foreground dark:text-white">Spring Boot</span> and{" "}
                <span className="font-semibold text-foreground dark:text-white">MongoDB</span>. I am also deeply invested in{" "}
                <span className="font-semibold text-coral-adaptive">native iOS development</span> using{" "}
                <span className="font-semibold text-foreground dark:text-white">Swift</span> and{" "}
                <span className="font-semibold text-foreground dark:text-white">SwiftUI</span>.
              </p>
              <p>
                Currently, my main focus lies in integrating{" "}
                <span className="font-semibold text-foreground dark:text-white">advanced AI capabilities</span>—such as{" "}
                <span className="font-semibold text-coral-adaptive">LLMs, RAG pipelines, and computer vision</span>—into practical, high-performance web and mobile products.
              </p>
              <p>
                Whether it&apos;s engineering a{" "}
                <span className="font-semibold text-foreground dark:text-white">document processing pipeline</span>, crafting a{" "}
                <span className="font-semibold text-foreground dark:text-white">fluid animated UI</span>, or architecting a{" "}
                <span className="font-semibold text-foreground dark:text-white">real-time citizen reporting platform</span>, I thrive on bridging the gap between{" "}
                <span className="font-semibold text-coral-adaptive">cutting-edge technology</span> and{" "}
                <span className="font-semibold text-foreground dark:text-white">exceptional user experience</span>.
              </p>
            </div>
          </motion.div>
        </div>

        {/* ── Desktop (md+): Unchanged original 2-column layout ── */}
        <div className="hidden md:grid md:grid-cols-2 gap-12 items-center relative">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            viewport={{ once: true }}
            className="space-y-6"
          >
            <p className="text-base md:text-lg leading-relaxed">
              I am a passionate software engineer specializing in <span className="font-bold italic">full-stack development</span>, <span className="font-bold italic">AI integrations</span>, and crafting <span className="font-bold italic">highly interactive digital experiences</span>. Over the years, my work has evolved from foundational programming to architecting complex, <span className="font-bold italic">production-ready applications</span>.
            </p>
            <p className="text-base md:text-lg leading-relaxed">
              My technical expertise spans modern web technologies like <span className="font-bold italic">Next.js</span>, <span className="font-bold italic">React</span>, and <span className="font-bold italic">Node.js</span>, alongside robust backend ecosystems like <span className="font-bold italic">Spring Boot</span> and <span className="font-bold italic">MongoDB</span>. I am also deeply invested in <span className="font-bold italic">native iOS development</span> using <span className="font-bold italic">Swift</span> and <span className="font-bold italic">SwiftUI</span>.
            </p>
            <p className="text-base md:text-lg leading-relaxed">
              Currently, my main focus lies in integrating <span className="font-bold italic">advanced AI capabilities</span>—such as <span className="font-bold italic">LLMs</span>, <span className="font-bold italic">RAG pipelines</span>, and <span className="font-bold italic">computer vision</span>—into practical, high-performance web and mobile products.
            </p>
            <p className="text-base md:text-lg leading-relaxed">
              Whether it's engineering a <span className="font-bold italic">complex document processing pipeline</span>, crafting a <span className="font-bold italic">fluid animated UI</span>, or architecting a <span className="font-bold italic">real-time citizen reporting platform</span>, I thrive on bridging the gap between <span className="font-bold italic">cutting-edge technology</span> and <span className="font-bold italic">exceptional user experience</span>.
            </p>

          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            viewport={{ once: true }}
            className="flex justify-center md:justify-center"
          >
            <div className="relative">
              <div className="absolute inset-0 bg-coral rounded-full blur-md opacity-20 transform -translate-x-4 translate-y-4"></div>
              <div className="relative border-4 border-coral-adaptive rounded-full overflow-hidden w-56 h-56 md:w-80 md:h-80">
                  <motion.img
                    src={profilePhoto.photoUrl}
                    alt="Abhay Raj Rathi"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1.5, ease: "easeInOut" }}
                    className={
                      profilePhoto.isCustom
                        ? "absolute inset-0 w-full h-full object-cover"
                        : "absolute inset-0 w-full h-full object-cover scale-[1.3] -translate-x-[10%] translate-y-[2%]"
                    }
                  />
              </div>
              <div className="absolute -bottom-4 -right-4 bg-cloud-dancer dark:bg-black p-2 md:p-3 rounded-full border-2 border-coral-adaptive transition-colors duration-300">
                <span className="text-coral-adaptive text-lg md:text-xl font-bold">ARR</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-width Skills Section */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          viewport={{ once: true }}
          className="mt-14 pt-6 md:mt-20 md:pt-16"
        >
          <h3 className="text-3xl md:text-4xl font-bold mb-10 md:mb-16 text-center tracking-tight">Technical Arsenal</h3>

          <div className="space-y-16">
            {/* Technical Skills */}
            <div>
              <h4 className="text-xl md:text-2xl font-medium mb-8 text-coral-adaptive flex items-center justify-center gap-3">
                <Code2 className="w-5 h-5 md:w-6 md:h-6" />
                Technical Skills
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-5 sm:gap-6 max-w-5xl mx-auto">
                  {technicalSkills.map((skill, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, scale: 0.5, y: 20 }}
                      whileInView={{ opacity: 1, scale: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 20,
                        delay: index * 0.1,
                      }}
                      whileHover={{
                        scale: 1.1,
                        transition: { duration: 0.2 }
                      }}
                      className="flex flex-col items-center space-y-3 cursor-pointer"
                    >
                      <motion.div
                        className="w-12 h-12 md:w-16 md:h-16 flex items-center justify-center bg-gray-200 dark:bg-gray-800 rounded-lg p-2 transition-colors duration-300"
                        whileHover={{
                          boxShadow: "0 0 20px rgba(212, 119, 107, 0.4)",
                        }}
                      >
                        <img
                          src={skill.logo}
                          alt={skill.name}
                          className="w-full h-full object-contain"
                        />
                      </motion.div>
                      <span className="text-xs md:text-sm font-medium text-center">
                        {skill.name}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Backend & Cloud Skills */}
            <div>
              <h4 className="text-xl md:text-2xl font-medium mb-8 text-blue-400 flex items-center justify-center gap-3">
                <Server className="w-5 h-5 md:w-6 md:h-6" />
                Backend & Cloud
              </h4>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-5 sm:gap-6 max-w-3xl mx-auto">
                  {backendSkills.map((skill, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, scale: 0.5, y: 20 }}
                      whileInView={{ opacity: 1, scale: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 20,
                        delay: index * 0.1 + 0.3, // Offset from technical skills
                      }}
                      whileHover={{
                        scale: 1.1,
                        transition: { duration: 0.2 }
                      }}
                      className={`flex flex-col items-center space-y-3 cursor-pointer ${index === 3 ? "col-start-2 sm:col-start-auto" : ""}`}
                    >
                      <motion.div
                        className="w-12 h-12 md:w-16 md:h-16 flex items-center justify-center bg-gray-200 dark:bg-gray-800 rounded-lg p-2 transition-colors duration-300"
                        whileHover={{
                          boxShadow: "0 0 20px rgba(96, 165, 250, 0.4)",
                        }}
                      >
                        <img
                          src={skill.logo}
                          alt={skill.name}
                          className="w-full h-full object-contain"
                        />
                      </motion.div>
                      <span className="text-xs md:text-sm font-medium text-center">
                        {skill.name}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* AI & Agentic Workflows */}
            <div>
              <h4 className="text-xl md:text-2xl font-medium mb-8 text-emerald-500 dark:text-emerald-400 flex items-center justify-center gap-3">
                <Cpu className="w-5 h-5 md:w-6 md:h-6" />
                AI & Agentic Workflows
              </h4>
              <div className="grid grid-cols-3 gap-5 sm:gap-6 max-w-2xl mx-auto">
                  {aiWorkflowSkills.map((skill, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, scale: 0.5, y: 20 }}
                      whileInView={{ opacity: 1, scale: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 20,
                        delay: index * 0.1 + 0.5,
                      }}
                      whileHover={{
                        scale: 1.1,
                        transition: { duration: 0.2 }
                      }}
                      className="flex flex-col items-center space-y-3 cursor-pointer"
                    >
                      <motion.div
                        className="w-12 h-12 md:w-16 md:h-16 flex items-center justify-center bg-gray-200 dark:bg-gray-800 rounded-lg p-2 overflow-hidden transition-colors duration-300"
                        whileHover={{
                          boxShadow: "0 0 20px rgba(52, 211, 153, 0.4)",
                        }}
                      >
                        {skill.logo ? (
                          <img
                            src={skill.logo}
                            alt={skill.name}
                            className={`w-full h-full object-contain ${skill.imageClassName ?? ""}`}
                          />
                        ) : (
                          skill.icon
                        )}
                      </motion.div>
                      <span className="text-xs md:text-sm font-medium text-center">
                        {skill.name}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Creative Skills */}
            <div>
              <h4 className="text-xl md:text-2xl font-medium mb-8 text-purple-400 flex items-center justify-center gap-3">
                <Palette className="w-5 h-5 md:w-6 md:h-6" />
                Creative Skills
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 max-w-2xl mx-auto">
                  {creativeSkills.map((skill, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, scale: 0.5, y: 20 }}
                      whileInView={{ opacity: 1, scale: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{
                        type: "spring",
                        stiffness: 260,
                        damping: 20,
                        delay: index * 0.1 + 0.6, // Offset from technical skills
                      }}
                      whileHover={{
                        scale: 1.1,
                        transition: { duration: 0.2 }
                      }}
                      className="flex flex-col items-center space-y-3 cursor-pointer"
                    >
                      <motion.div
                        className="w-12 h-12 md:w-16 md:h-16 flex items-center justify-center bg-gray-200 dark:bg-gray-800 rounded-lg p-2 transition-colors duration-300"
                        whileHover={{
                          boxShadow: "0 0 20px rgba(192, 132, 252, 0.4)",
                        }}
                      >
                        <img
                          src={skill.logo}
                          alt={skill.name}
                          className="w-full h-full object-contain"
                        />
                      </motion.div>
                      <span className="text-xs md:text-sm font-medium text-center">
                        {skill.name}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default AboutSection;
