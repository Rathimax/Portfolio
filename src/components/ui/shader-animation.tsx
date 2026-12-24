"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"

// PANTONE 11-4201 Cloud Dancer (#F0EEE9) & Dusty Rose / Muted Coral (#B85A4E)
const CLOUD_DANCER_RGB = new THREE.Vector3(240 / 255, 238 / 255, 233 / 255)
const DARK_BASE_RGB = new THREE.Vector3(0, 0, 0)
const LIGHT_LINE_RGB = new THREE.Vector3(184 / 255, 90 / 255, 78 / 255)
const DARK_LINE_RGB = new THREE.Vector3(1, 1, 1)

export function ShaderAnimation() {
    const containerRef = useRef<HTMLDivElement>(null)
    const [isDark, setIsDark] = useState(() =>
        typeof document !== "undefined"
            ? document.documentElement.classList.contains("dark")
            : true
    )
    const [contextLost, setContextLost] = useState(false)
    const isDarkRef = useRef(isDark)
    isDarkRef.current = isDark

    useEffect(() => {
        setIsDark(document.documentElement.classList.contains("dark"))

        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.attributeName === "class") {
                    setIsDark(document.documentElement.classList.contains("dark"))
                }
            }
        })

        observer.observe(document.documentElement, { attributes: true })
        return () => observer.disconnect()
    }, [])

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const isMobile = window.innerWidth < 768
        // Cap pixel ratio heavily on mobile GPUs to prevent Adreno/Mali watchdog crashes
        const maxDpr = isMobile ? 1.5 : 2

        const vertexShader = `
      void main() {
        gl_Position = vec4( position, 1.0 );
      }
    `

        const fragmentShader = `
      precision ${isMobile ? "mediump" : "highp"} float;
      uniform vec2 resolution;
      uniform float time;
      uniform vec3 baseColor;
      uniform vec3 lineColor;
      uniform float isDarkTheme;

      void main(void) {
        vec2 uv = (gl_FragCoord.xy * 2.0 - resolution.xy) / min(resolution.x, resolution.y);
        float t = time * 0.05;
        float lineWidth = 0.002;

        vec3 intensity = vec3(0.0);
        for (int j = 0; j < 3; j++) {
          for (int i = 0; i < 5; i++) {
            float denom = abs(fract(t - 0.01 * float(j) + float(i) * 0.01) * 5.0 - length(uv) + mod(uv.x + uv.y, 0.2));
            intensity[j] += lineWidth * float(i * i) / max(denom, 0.001);
          }
        }

        vec3 finalColor;
        if (isDarkTheme > 0.5) {
          finalColor = baseColor + (lineColor * intensity);
        } else {
          finalColor = baseColor - ((vec3(1.0) - lineColor) * intensity * 0.8);
        }

        gl_FragColor = vec4(clamp(finalColor, 0.0, 1.0), 1.0);
      }
    `

        const camera = new THREE.Camera()
        camera.position.z = 1

        const scene = new THREE.Scene()
        const geometry = new THREE.PlaneGeometry(2, 2)

        const uniforms = {
            time: { value: 1.0 },
            resolution: { value: new THREE.Vector2() },
            baseColor: { value: (isDarkRef.current ? DARK_BASE_RGB : CLOUD_DANCER_RGB).clone() },
            lineColor: { value: (isDarkRef.current ? DARK_LINE_RGB : LIGHT_LINE_RGB).clone() },
            isDarkTheme: { value: isDarkRef.current ? 1.0 : 0.0 },
        }

        const material = new THREE.ShaderMaterial({
            uniforms,
            vertexShader,
            fragmentShader,
            depthWrite: false,
            depthTest: false,
        })

        const mesh = new THREE.Mesh(geometry, material)
        scene.add(mesh)

        let renderer: THREE.WebGLRenderer
        try {
            renderer = new THREE.WebGLRenderer({
                antialias: !isMobile,
                powerPreference: "low-power",
            })
        } catch {
            setContextLost(true)
            geometry.dispose()
            material.dispose()
            return
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr))
        const dom = renderer.domElement
        dom.style.width = "100%"
        dom.style.height = "100%"
        dom.style.display = "block"
        container.appendChild(dom)

        let lastW = 0
        let lastH = 0
        let disposed = false
        let isVisible = true
        let isTabVisible = document.visibilityState === "visible"
        let isLost = false
        let rafId: number | null = null

        const syncSize = (force = false) => {
            const w = container.clientWidth
            const h = container.clientHeight
            if (w <= 0 || h <= 0) return
            // Ignore small vertical-only resizes caused by Android Chrome URL bar collapsing mid-scroll
            if (!force && Math.abs(w - lastW) <= 1 && Math.abs(h - lastH) <= 140) {
                return
            }
            lastW = w
            lastH = h
            renderer.setSize(w, h, false)
            uniforms.resolution.value.set(dom.width, dom.height)
        }

        const renderOneFrame = () => {
            if (disposed || isLost) return
            const darkNow = isDarkRef.current
            uniforms.baseColor.value.copy(darkNow ? DARK_BASE_RGB : CLOUD_DANCER_RGB)
            uniforms.lineColor.value.copy(darkNow ? DARK_LINE_RGB : LIGHT_LINE_RGB)
            uniforms.isDarkTheme.value = darkNow ? 1.0 : 0.0
            renderer.render(scene, camera)
        }

        const stopLoop = () => {
            if (rafId !== null) {
                cancelAnimationFrame(rafId)
                rafId = null
            }
        }

        const animate = () => {
            if (disposed || isLost || !isVisible || !isTabVisible) {
                rafId = null
                return
            }
            uniforms.time.value += 0.05
            renderOneFrame()
            rafId = requestAnimationFrame(animate)
        }

        const startLoop = () => {
            if (disposed || isLost || !isVisible || !isTabVisible || rafId !== null) return
            rafId = requestAnimationFrame(animate)
        }

        const onWindowResize = () => syncSize(false)
        const onVisibilityChange = () => {
            isTabVisible = document.visibilityState === "visible"
            if (isTabVisible && isVisible) startLoop()
            else stopLoop()
        }

        const onContextLost = (e: Event) => {
            e.preventDefault()
            isLost = true
            stopLoop()
            setContextLost(true)
        }

        const onContextRestored = () => {
            isLost = false
            setContextLost(false)
            syncSize(true)
            renderOneFrame()
            startLoop()
        }

        dom.addEventListener("webglcontextlost", onContextLost, false)
        dom.addEventListener("webglcontextrestored", onContextRestored, false)
        window.addEventListener("resize", onWindowResize, { passive: true })
        document.addEventListener("visibilitychange", onVisibilityChange)

        const io = new IntersectionObserver(
            (entries) => {
                isVisible = entries.some((entry) => entry.isIntersecting)
                if (isVisible && isTabVisible) startLoop()
                else stopLoop()
            },
            { rootMargin: "120px" }
        )
        io.observe(container)

        syncSize(true)
        renderOneFrame()
        startLoop()

        return () => {
            disposed = true
            stopLoop()
            io.disconnect()
            window.removeEventListener("resize", onWindowResize)
            document.removeEventListener("visibilitychange", onVisibilityChange)
            dom.removeEventListener("webglcontextlost", onContextLost)
            dom.removeEventListener("webglcontextrestored", onContextRestored)
            if (dom.parentNode === container) {
                container.removeChild(dom)
            }
            renderer.dispose()
            geometry.dispose()
            material.dispose()
        }
    }, [])

    return (
        <div
            ref={containerRef}
            className={`absolute inset-0 w-full h-full -z-0 transition-colors duration-300 ${
                isDark ? "bg-black" : "bg-cloud-dancer"
            } ${contextLost ? "opacity-0" : "opacity-100"}`}
            style={{ overflow: "hidden" }}
            aria-hidden="true"
        />
    )
}
