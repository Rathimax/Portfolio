'use client';

import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import React, {
    forwardRef,
    HTMLAttributes,
    ReactNode,
    Ref,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

if (typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);
}

function useMergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
    return useMemo(() => {
        if (refs.every((ref) => ref == null)) return null;
        return (node: T) => {
            refs.forEach((ref) => {
                if (typeof ref === 'function') {
                    ref(node);
                } else if (ref != null) {
                    (ref as React.MutableRefObject<T | null>).current = node;
                }
            });
        };
    }, [refs]);
}

export function useIsDesktop(breakpoint = 1024) {
    const [isDesktop, setIsDesktop] = useState(() => {
        if (typeof window === 'undefined') return true;
        return window.innerWidth >= breakpoint;
    });

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const handleResize = () => {
            setIsDesktop(window.innerWidth >= breakpoint);
        };

        handleResize();

        let timeoutId: NodeJS.Timeout;
        const debouncedResize = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(handleResize, 100);
        };

        window.addEventListener('resize', debouncedResize);
        return () => {
            window.removeEventListener('resize', debouncedResize);
            clearTimeout(timeoutId);
        };
    }, [breakpoint]);

    return isDesktop;
}

function useResponsiveValue(baseValue: number, mobileValue: number) {
    const [value, setValue] = useState(() => {
        if (typeof window === 'undefined') return baseValue;
        return window.innerWidth < 768 ? mobileValue : baseValue;
    });

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const handleResize = () => {
            setValue(window.innerWidth < 768 ? mobileValue : baseValue);
        };

        handleResize();

        let timeoutId: NodeJS.Timeout;
        const debouncedResize = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(handleResize, 100);
        };

        window.addEventListener('resize', debouncedResize);
        return () => {
            window.removeEventListener('resize', debouncedResize);
            clearTimeout(timeoutId);
        };
    }, [baseValue, mobileValue]);

    return value;
}

export interface RadialScrollGalleryProps
    extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
    /**
     * Render function that returns the array of items to be placed on the wheel.
     * Receives the currently `hoveredIndex` to allow for parent-controlled hover states.
     */
    children: (hoveredIndex: number | null) => ReactNode[];
    /**
     * The vertical scroll distance (in pixels) required to complete one full 360-degree rotation.
     * Defaults to 2500.
     */
    scrollDuration?: number;
    /**
     * Percentage of the circle visible above the fold (0-100).
     * Determines how "deep" the wheel is buried. Defaults to 45.
     */
    visiblePercentage?: number;
    /** Radius of the circle on desktop devices (>=768px). */
    baseRadius?: number;
    /** Radius of the circle on mobile devices (<768px). */
    mobileRadius?: number;
    /**
     * GSAP ScrollTrigger start position string (e.g., "top 80%", "center center").
     */
    startTrigger?: string;
    /** Callback fired when an item is clicked or selected via keyboard. */
    onItemSelect?: (index: number) => void;
    /** Rotational direction of the wheel. */
    direction?: 'ltr' | 'rtl';
    /** Disables all interactions and applies a grayscale effect. */
    disabled?: boolean;
}

/**
 * A scroll-driven interaction that rotates items along a large, partially hidden circle.
 * The component pins itself to the viewport while the user scrolls through the rotational progress.
 */
export const RadialScrollGallery = forwardRef<
    HTMLDivElement,
    RadialScrollGalleryProps
>(
    (
        {
            children,
            scrollDuration = 2500,
            visiblePercentage = 45,
            baseRadius = 550,
            mobileRadius = 220,
            className = '',
            startTrigger = 'center center',
            onItemSelect,
            direction = 'ltr',
            disabled = false,
            ...rest
        },
        ref
    ) => {
        const pinRef = useRef<HTMLDivElement>(null);
        const containerRef = useRef<HTMLUListElement>(null);
        const childRef = useRef<HTMLLIElement>(null);

        const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
        const [childSize, setChildSize] = useState<{ w: number; h: number } | null>(
            null
        );
        const [isMounted, setIsMounted] = useState(false);
        const isDesktop = useIsDesktop(1024);

        const currentRadius = useResponsiveValue(baseRadius, mobileRadius);
        const circleDiameter = currentRadius * 2;

        const { visibleDecimal, hiddenDecimal } = useMemo(() => {
            const clamped = Math.max(10, Math.min(100, visiblePercentage));
            const v = clamped / 100;
            return { visibleDecimal: v, hiddenDecimal: 1 - v };
        }, [visiblePercentage]);

        const childrenNodes = useMemo(
            () => React.Children.toArray(children(hoveredIndex)),
            [children, hoveredIndex]
        );
        const childrenCount = childrenNodes.length;

        // Measure the first child to determine layout buffers.
        // This ensures the container is tall enough to prevent clipping as items rotate.
        useEffect(() => {
            setIsMounted(true);

            if (!childRef.current) return;

            const observer = new ResizeObserver((entries) => {
                let hasChanged = false;
                for (const entry of entries) {
                    setChildSize({
                        w: entry.contentRect.width,
                        h: entry.contentRect.height,
                    });
                    hasChanged = true;
                }
                if (hasChanged) {
                    ScrollTrigger.refresh();
                }
            });

            observer.observe(childRef.current);
            return () => observer.disconnect();
        }, [childrenCount]);

        useGSAP(
            () => {
                if (!isDesktop || !pinRef.current || !containerRef.current || childrenCount === 0)
                    return;

                const prefersReducedMotion = window.matchMedia(
                    '(prefers-reduced-motion: reduce)'
                ).matches;

                if (!prefersReducedMotion) {
                    gsap.to(containerRef.current, {
                        rotation: 360,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: pinRef.current,
                            pin: true,
                            fastScrollEnd: true,
                            start: startTrigger,
                            end: `+=${scrollDuration}`,
                            scrub: 1,
                            invalidateOnRefresh: true,
                        },
                    });
                }
            },
            {
                scope: pinRef,
                dependencies: [
                    scrollDuration,
                    currentRadius,
                    startTrigger,
                    childrenCount,
                    isDesktop,
                ],
            }
        );

        if (childrenCount === 0) return null;

        // Fallback for Mobile/Tablet (< 1024px)
        if (!isDesktop) {
            return (
                <div
                    key="mobile-gallery"
                    ref={ref}
                    className={`w-full flex flex-col gap-12 items-center py-10 px-4 ${className}`}
                    {...rest}
                >
                    {childrenNodes.map((child, index) => (
                        <div
                            key={index}
                            className="w-full flex justify-center px-4"
                            onMouseEnter={() => !disabled && setHoveredIndex(index)}
                            onMouseLeave={() => !disabled && setHoveredIndex(null)}
                            onFocus={() => !disabled && setHoveredIndex(index)}
                            onBlur={() => !disabled && setHoveredIndex(null)}
                        >
                            <div className={`w-[350px] max-w-full h-[440px] transition-all duration-500 ease-out ${hoveredIndex === index ? 'scale-105' : 'scale-100'}`}>
                                {child}
                            </div>
                        </div>
                    ))}
                </div>
            );
        }

        const maxCardHeight = childSize ? childSize.h : 400; // max card size
        const scaleFactor = 1.20; // Matches user's manual change
        const topPaddingRequired = (maxCardHeight * scaleFactor) / 2 + 50; // Accounting for scale-120 + -translate-y-6

        const visibleAreaHeight = circleDiameter * visibleDecimal + topPaddingRequired;

        return (
            <div
                key="desktop-gallery"
                ref={ref}
                className={`w-full relative ${className}`}
                {...rest}
            >
                <div ref={pinRef} className="w-full relative">
                    <div
                        className='relative w-full overflow-hidden'
                        style={{
                            height: `${visibleAreaHeight}px`,
                            maskImage:
                                'linear-gradient(to top, transparent 0%, black 15%, black 100%)',
                            WebkitMaskImage:
                                'linear-gradient(to top, transparent 0%, black 15%, black 100%)',
                            transformStyle: 'preserve-3d',
                            backfaceVisibility: 'hidden',
                        }}
                    >
                        <ul
                            ref={containerRef}
                            className={`
              absolute left-1/2 -translate-x-1/2 will-change-transform m-0 p-0 list-none
              transition-opacity duration-500 ease-out
              ${disabled ? 'opacity-50 pointer-events-none grayscale' : ''}
              ${isMounted ? 'opacity-100' : 'opacity-0'}
            `}
                            dir={direction}
                            style={{
                                width: circleDiameter,
                                height: circleDiameter,
                                bottom: -(circleDiameter * 0.66),
                                transformStyle: 'preserve-3d',
                                backfaceVisibility: 'hidden',
                            }}
                        >
                            {childrenNodes.map((child, index) => {
                                const angle = (index / childrenCount) * 2 * Math.PI;
                                let x = currentRadius * Math.cos(angle);
                                const y = currentRadius * Math.sin(angle);

                                if (direction === 'rtl') {
                                    x = -x;
                                }

                                const rotationAngle = (angle * 180) / Math.PI;
                                const isHovered = hoveredIndex === index;
                                const isAnyHovered = hoveredIndex !== null;

                                return (
                                    <li
                                        key={index}
                                        ref={index === 0 ? childRef : null}
                                        className='absolute top-1/2 left-1/2'
                                        style={{
                                            zIndex: isHovered ? 100 : 10,
                                            transform: `translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) rotate(${rotationAngle + 90
                                                }deg)`,
                                        }}
                                    >
                                        {/* 
                    Using a generic div with role="button" instead of <button> 
                    to allow passing interactive children (like <Link>) without creating invalid HTML nesting.
                  */}
                                        <div
                                            role='button'
                                            tabIndex={disabled ? -1 : 0}
                                            onClick={() => !disabled && onItemSelect?.(index)}
                                            onKeyDown={(e) => {
                                                if (disabled) return;
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    onItemSelect?.(index);
                                                }
                                            }}
                                            onMouseEnter={() => !disabled && setHoveredIndex(index)}
                                            onMouseLeave={() => !disabled && setHoveredIndex(null)}
                                            onFocus={() => !disabled && setHoveredIndex(index)}
                                            onBlur={() => !disabled && setHoveredIndex(null)}
                                            className={`
                      block cursor-pointer outline-none text-left
                      focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2
                      rounded-xl transition-all duration-500 ease-out will-change-transform
                      ${isHovered ? 'scale-120 -translate-y-6 z-50' : 'scale-100'}
                      ${isAnyHovered && !isHovered
                                                    ? 'blur-[2px] opacity-40 grayscale'
                                                    : 'blur-0 opacity-100'
                                                }
                    `}
                                        >
                                            {child}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    {/* Desktop center arch scroll cue (unmasked & positioned high enough for laptop viewports) */}
                    <div
                        aria-hidden="true"
                        className={`pointer-events-none select-none absolute left-1/2 -translate-x-1/2 bottom-[152px] xl:bottom-[168px] z-20 flex flex-col items-center gap-1.5 text-center transition-opacity duration-500 ${
                            hoveredIndex !== null ? 'opacity-20' : 'opacity-100'
                        }`}
                    >
                        <div className="relative flex h-7 w-[18px] items-start justify-center rounded-full border border-foreground/30 p-1 dark:border-white/30">
                            <span className="h-1.5 w-0.5 rounded-full bg-foreground/45 dark:bg-white/45 motion-safe:animate-bounce" />
                        </div>
                        <div className="space-y-0.5">
                            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-foreground/45 dark:text-white/45">
                                Scroll down to rotate
                            </p>
                            <p className="text-[10px] text-foreground/35 dark:text-white/35">
                                Keep cursor here &amp; scroll
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }
);

RadialScrollGallery.displayName = 'RadialScrollGallery';
