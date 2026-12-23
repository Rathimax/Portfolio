'use client';

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { RadialScrollGallery, useIsDesktop } from '@/components/ui/portfolio-and-image-gallery';
import { WarpCarousel, WarpCarouselProject } from '@/components/ui/warp-carousel';
import { ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import ProjectExpandModal, { ProjectModalData } from "@/components/ProjectExpandModal";
import { DEFAULT_PROJECTS } from '@/data/defaultProjects';
import { subscribePublishedProjects } from '@/lib/projectsService';
import { PortfolioProject } from '@/types/project';

export default function DemoRadialScrollGalleryBento() {
    const isDesktop = useIsDesktop(1024);
    const [projects, setProjects] = useState<PortfolioProject[]>(DEFAULT_PROJECTS);

    // Modal state
    const [selectedProject, setSelectedProject] = useState<ProjectModalData | null>(null);
    const [originRect, setOriginRect] = useState<DOMRect | null>(null);

    useEffect(() => {
        const unsubscribe = subscribePublishedProjects((liveProjects) => {
            setProjects(liveProjects);
        });
        return () => unsubscribe();
    }, []);

    const carouselProjects: WarpCarouselProject[] = useMemo(
        () =>
            projects.map((p) => ({
                id: p.docId,
                legacyId: p.legacyId,
                title: p.title,
                description: p.description,
                image: p.image,
                tags: p.tags,
                githubUrl: p.githubUrl,
                liveUrl: p.liveUrl,
                accentHex: p.accentHex,
                altHex: p.altHex,
            })),
        [projects]
    );

    const openProjectModal = useCallback((project: PortfolioProject, rect: DOMRect | null) => {
        setOriginRect(rect);
        setSelectedProject({
            id: project.docId,
            title: project.title,
            description: project.description,
            detailedDescription: project.detailedDescription ?? "",
            features: project.features,
            images: project.images.length > 0 ? project.images : [project.image],
            tags: project.tags,
            githubUrl: project.githubUrl,
            liveUrl: project.liveUrl,
        });
    }, []);

    const handleMobileExplore = useCallback(
        (project: WarpCarouselProject, cardEl: HTMLDivElement | null) => {
            const fullProject = projects.find((p) => p.docId === String(project.id));
            if (!fullProject) return;
            openProjectModal(fullProject, cardEl ? cardEl.getBoundingClientRect() : null);
        },
        [openProjectModal, projects]
    );

    const handleDesktopCardClick = useCallback(
        (project: PortfolioProject, e: React.MouseEvent<HTMLDivElement>) => {
            openProjectModal(project, e.currentTarget.getBoundingClientRect());
        },
        [openProjectModal]
    );

    const handleCloseModal = useCallback(() => {
        setSelectedProject(null);
        // Keep originRect until exit animation finishes
        setTimeout(() => setOriginRect(null), 700);
    }, []);

    // Key the gallery on project count & IDs so scroll animations re-measure cleanly when Firestore updates
    const galleryKey = useMemo(
        () => projects.map((p) => p.docId).join('|'),
        [projects]
    );

    return (
        <>
            <section id="projects" className="text-foreground w-full bg-transparent">
                <div className="pt-12 pb-2 text-center">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                        viewport={{ once: true }}
                        className="max-w-7xl mx-auto px-4"
                    >
                        <h2 className="text-3xl md:text-5xl font-bold mb-4 text-gray-900 dark:text-white">
                            PROJECTS
                        </h2>
                        <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
                            A showcase of my design and development work
                        </p>
                        <p className="hidden lg:block text-xs md:text-sm text-muted-foreground/70 max-w-2xl mx-auto mt-1 italic">
                            (Tap on any card to explore project details)
                        </p>
                        <p className="lg:hidden text-xs text-muted-foreground/70 max-w-2xl mx-auto mt-1 italic">
                            (Swipe to spin · Tap centered card to explore)
                        </p>
                    </motion.div>
                </div>

                {!isDesktop ? (
                    <WarpCarousel
                        key={`warp-${galleryKey}`}
                        projects={carouselProjects}
                        onExplore={handleMobileExplore}
                    />
                ) : (
                <RadialScrollGallery
                    key={`radial-${galleryKey}`}
                    className="pt-0 pb-20"
                    baseRadius={700}
                    mobileRadius={350}
                    visiblePercentage={45}
                    scrollDuration={4000}
                    startTrigger="center center"
                >
                    {(hoveredIndex) =>
                        projects.map((project, index) => {
                            const isActive = hoveredIndex === index;

                            // ── Desktop Card ──
                            return (
                                <div
                                    key={project.docId}
                                    className="group relative w-[240px] h-[340px] sm:w-[280px] sm:h-[380px] overflow-hidden rounded-xl bg-card border border-border shadow-lg block cursor-pointer"
                                    onClick={(e) => handleDesktopCardClick(project, e)}
                                >
                                    <div className="absolute inset-0 overflow-hidden">
                                        <img
                                            src={project.image}
                                            alt={project.title}
                                            className={`h-full w-full object-cover transition-transform duration-700 ease-out ${isActive ? 'scale-110' : 'scale-100'
                                                }`}
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/10 to-transparent opacity-60" />
                                    </div>

                                    <div className="absolute inset-0 flex flex-col justify-between p-4">
                                        <div className="flex justify-between items-start">
                                            <Badge variant="secondary" className="text-[10px] px-2 py-0 bg-background/80 backdrop-blur">
                                                {project.tags[0] ?? 'Project'}
                                            </Badge>
                                            <div className="flex flex-col gap-2 items-end">
                                                <div
                                                    className={`group/link h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground transition-all duration-500 ease-out overflow-hidden ${isActive ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2'
                                                        } w-6 hover:w-24 shadow-lg`}
                                                >
                                                    <div className="flex items-center justify-center">
                                                        <ArrowUpRight
                                                            size={12}
                                                            className={`shrink-0 transition-transform duration-500 ${isActive ? 'rotate-0' : '-rotate-45'
                                                                }`}
                                                        />
                                                        <span className="text-[10px] font-bold whitespace-nowrap overflow-hidden max-w-0 opacity-0 group-hover/link:max-w-[40px] group-hover/link:opacity-100 group-hover/link:ml-1.5 transition-all duration-500 ease-out uppercase">
                                                            View
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className={`transition-transform duration-500 ${isActive ? 'translate-y-0' : 'translate-y-2'}`}>
                                            <h3 className="text-xl font-bold leading-tight text-foreground">{project.title}</h3>
                                            <div className={`h-0.5 bg-primary mt-2 transition-all duration-500 ${isActive ? 'w-full opacity-100' : 'w-0 opacity-0'}`} />
                                            {isActive && (
                                                <p className="mt-2 text-[10px] text-white/60 uppercase tracking-wider font-medium">
                                                    Click to explore →
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    }
                </RadialScrollGallery>
                )}
            </section>

            {/* Modal — rendered outside section to avoid z-index / overflow clipping */}
            <ProjectExpandModal
                project={selectedProject}
                originRect={originRect}
                onClose={handleCloseModal}
            />
        </>
    );
}
