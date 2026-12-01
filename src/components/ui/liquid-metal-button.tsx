"use client";
import { useIntroLifecycle } from "./IntroLifecycle";

import { liquidMetalFragmentShader, ShaderMount } from "@paper-design/shaders";
import { Sparkles } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { useAppliedHexagon } from "./ShapePreview";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import { liquidMetalMaterial, liquidMetalPixelBudget } from "./liquid-metal-material";

interface LiquidMetalButtonProps {
  label?: string;
  /** Stack the label inside compact shapes such as a circular CTA. */
  stackedLabel?: boolean;
  onClick?: () => void;
  viewMode?: "text" | "icon";
  /** Override text-mode width (px). Default: 160 */
  width?: number;
  /** Text-mode height; icon mode remains 46px. */
  height?: number;
  /** Pause the shader and decorative click/hover animation. */
  paused?: boolean;
  /** Use the CSS metal edge without creating a GPU context on constrained surfaces. */
  shaderEnabled?: boolean;
  /** "red" = dark-red interior + white text (default). "white" = white interior + red text. */
  variant?: "red" | "white";
  /** Tint the exposed liquid-metal edge. */
  metalTone?: "silver" | "gold";
  /** Override the text/icon color. Falls back to variant default when omitted. */
  textColor?: string;
  /** Remove the drop shadow (e.g. when placed on a dark nav bar). */
  noShadow?: boolean;
}

export function LiquidMetalButton({
  label = "Get Started",
  stackedLabel = false,
  onClick,
  viewMode = "text",
  width = 160,
  height = 46,
  paused = false,
  shaderEnabled = true,
  variant = "red",
  metalTone = "silver",
  textColor,
  noShadow = false,
}: LiquidMetalButtonProps) {
  const { released } = useIntroLifecycle();
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [ripples, setRipples] = useState<
    Array<{ x: number; y: number; id: number }>
  >([]);
  const frameRef = useRef<HTMLDivElement>(null);
  const shaderRef = useRef<HTMLDivElement>(null);
  const shaderMount = useRef<ShaderMount | null>(null);
  const shaderFailed = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rippleId = useRef(0);
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rippleTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const metalFilter = metalTone === "gold"
    ? "sepia(1) saturate(2.5) hue-rotate(2deg) brightness(1.03) contrast(1.12)"
    : undefined;

  const dimensions = useMemo(() => {
    if (viewMode === "icon") {
      return {
        width: "46px",
        height: "46px",
        innerWidth: "42px",
        innerHeight: "42px",
        shaderWidth: "46px",
        shaderHeight: "46px",
      };
    } else {
      // Sections can opt into rem sizing while every shader layer stays aligned.
      const resolvedWidth = `var(--liquid-button-width, ${width}px)`;
      const resolvedHeight = `var(--liquid-button-height, ${height}px)`;
      return {
        width: resolvedWidth,
        height: resolvedHeight,
        innerWidth: `calc(${resolvedWidth} - var(--liquid-inner-trim, 4px))`,
        innerHeight: `calc(${resolvedHeight} - var(--liquid-inner-trim, 4px))`,
        shaderWidth: resolvedWidth,
        shaderHeight: resolvedHeight,
      };
    }
  }, [viewMode, width, height]);

  const isInView = useInView(frameRef, { amount: .01 });
  const hexagon = useAppliedHexagon();
  const usePillShader = shaderEnabled && !hexagon;
  const { available, running } = useDecorativeMotion(released && !paused && isInView);
  const shaderAvailable = available && usePillShader;

  useEffect(() => {
    const shaderElement = shaderRef.current;
    if (!shaderElement || !shaderAvailable) return;
    const useFallback = () => {
      shaderFailed.current = true;
      shaderMount.current?.dispose();
      shaderMount.current = null;
      shaderElement.dataset.shaderState = "fallback";
    };
    shaderElement.addEventListener("webglcontextlost", useFallback, { capture: true });
    return () => {
      shaderElement.removeEventListener("webglcontextlost", useFallback, { capture: true });
      shaderMount.current?.dispose();
      shaderMount.current = null;
      delete shaderElement.dataset.shaderState;
    };
  }, [shaderAvailable]);

  useEffect(() => {
    const shaderElement = shaderRef.current;
    if (!shaderElement || !shaderAvailable || shaderFailed.current) return;
    if (running && !shaderMount.current) {
      try {
        shaderMount.current = new ShaderMount(
          shaderElement, liquidMetalFragmentShader, liquidMetalMaterial,
          { antialias: false, powerPreference: 'low-power' }, 0, 0, 1.5, liquidMetalPixelBudget
        );
        shaderElement.dataset.shaderState = "ready";
      } catch {
        shaderFailed.current = true;
        shaderElement.replaceChildren();
        shaderElement.dataset.shaderState = "fallback";
      }
    }
    shaderMount.current?.setSpeed(running ? (isHovered ? 1 : .6) : 0);
    return () => { if (clickTimer.current) clearTimeout(clickTimer.current); };
  }, [isHovered, running, shaderAvailable]);

  useEffect(() => {
    const timers = rippleTimers.current;
    return () => { timers.forEach(clearTimeout); timers.clear(); };
  }, []);

  const handleMouseEnter = () => {
    if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) {
      setIsHovered(true);
    }
  };

  const handleMouseLeave = () => {
    if (typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches) {
      setIsHovered(false);
      setIsPressed(false);
    }
  };

  const handleTouchStart = () => setIsPressed(true);
  const handleTouchEnd = () => setIsPressed(false);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (running && shaderMount.current) {
      shaderMount.current.setSpeed(2.4);
      if (clickTimer.current) clearTimeout(clickTimer.current);
      clickTimer.current = setTimeout(() => {
        clickTimer.current = null;
        if (!document.hidden) shaderMount.current?.setSpeed(isHovered ? 1 : .6);
      }, 300);
    }

    if (running && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const ripple = { x, y, id: rippleId.current++ };

      setRipples((prev) => [...prev, ripple]);
      const timer = setTimeout(() => {
        rippleTimers.current.delete(timer);
        setRipples((prev) => prev.filter((r) => r.id !== ripple.id));
      }, 600);
      rippleTimers.current.add(timer);
    }

    onClick?.();
  };

  return (
    <div className="relative inline-block">
      <div
        style={{
          perspective: "1000px",
          perspectiveOrigin: "50% 50%",
        }}
      >
        <div
          ref={frameRef}
          data-hex-metal-available={hexagon && available}
          data-hex-metal-active={hexagon && running}
          style={{
            position: "relative",
            width: dimensions.width,
            height: dimensions.height,
            transformStyle: "preserve-3d",
            transition:
              "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.4s ease, height 0.4s ease",
            transform: "none",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: dimensions.width,
              height: dimensions.height,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              transformStyle: "preserve-3d",
              transition:
                "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.4s ease, height 0.4s ease, gap 0.4s ease",
              transform: "translateZ(20px)",
              zIndex: 30,
              pointerEvents: "none",
            }}
          >
            {viewMode === "icon" && (
              <Sparkles
                size={16}
                style={{
                  color: textColor ?? (variant === "white" ? "#e5192a" : "#ffffff"),
                  filter: "drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.5))",
                  transition: "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  transform: "scale(1)",
                }}
              />
            )}
            {viewMode === "text" && (
              <span
                style={{
                  fontSize: "var(--liquid-button-label-size, 14px)",
                  color: textColor ?? (variant === "white" ? "#e5192a" : "#ffffff"),
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase" as const,
                  // No text shadow — clean crisp letters, button outer shadow is preserved
                  textShadow: "none",
                  transition: "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  transform: "scale(1)",
                  whiteSpace: stackedLabel ? "pre-line" : "var(--liquid-button-label-wrap, nowrap)",
                  lineHeight: 1.2,
                  maxWidth: stackedLabel ? "120px" : "var(--liquid-button-label-max-width, none)",
                }}
              >
                {label}
              </span>
            )}
          </div>

          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: dimensions.width,
              height: dimensions.height,
              transformStyle: "preserve-3d",
              transition:
                "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.4s ease, height 0.4s ease",
              transform: `translateZ(10px) ${isPressed ? "translateY(1px) scale(0.98)" : "translateY(0) scale(1)"}`,
              zIndex: 20,
            }}
          >
            <div data-shape-metal-interior
              style={{
                width: dimensions.innerWidth,
                height: dimensions.innerHeight,
                margin: "calc(var(--liquid-inner-trim, 4px) / 2)",
                borderRadius: "100px",
                background: variant === "white"
                  ? "linear-gradient(180deg, #ffffff 0%, #f0ece8 100%)"
                  : "linear-gradient(180deg, #c01020 0%, #7a0010 50%, #3d0008 100%)",
                boxShadow: isPressed
                  ? "inset 0px 2px 4px rgba(0, 0, 0, 0.4), inset 0px 1px 2px rgba(0, 0, 0, 0.3)"
                  : "none",
                transition:
                  "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.4s ease, height 0.4s ease, box-shadow 0.15s cubic-bezier(0.4, 0, 0.2, 1)",
              }}
            />
          </div>

          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: dimensions.width,
              height: dimensions.height,
              transformStyle: "preserve-3d",
              transition:
                "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.4s ease, height 0.4s ease",
              transform: `translateZ(0px) ${isPressed ? "translateY(1px) scale(0.98)" : "translateY(0) scale(1)"}`,
              zIndex: 10,
            }}
          >
            <div data-shape-metal-surface
              style={{
                height: dimensions.height,
                width: dimensions.width,
                borderRadius: "100px",
                boxShadow: noShadow
                  ? "none"
                  : isPressed
                    ? "0px 0px 0px 1px rgba(0, 0, 0, 0.5), 0px 1px 2px 0px rgba(0, 0, 0, 0.3)"
                    : isHovered
                      ? "0px 0px 0px 1px rgba(0, 0, 0, 0.4), 0px 12px 6px 0px rgba(0, 0, 0, 0.05), 0px 8px 5px 0px rgba(0, 0, 0, 0.1), 0px 4px 4px 0px rgba(0, 0, 0, 0.15), 0px 1px 2px 0px rgba(0, 0, 0, 0.2)"
                      : "0px 0px 0px 1px rgba(0, 0, 0, 0.3), 0px 36px 14px 0px rgba(0, 0, 0, 0.02), 0px 20px 12px 0px rgba(0, 0, 0, 0.08), 0px 9px 9px 0px rgba(0, 0, 0, 0.12), 0px 2px 5px 0px rgba(0, 0, 0, 0.15)",
                transition:
                  "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.4s ease, height 0.4s ease, box-shadow 0.15s cubic-bezier(0.4, 0, 0.2, 1)",
                background: "rgb(0 0 0 / 0)",
              }}
            >
              <div
                ref={shaderRef}
                className="shader-container-exploded"
                data-shader-enabled={usePillShader}
                style={{
                  borderRadius: "100px",
                  overflow: "hidden",
                  position: "relative",
                  width: dimensions.shaderWidth,
                  maxWidth: dimensions.shaderWidth,
                  height: dimensions.shaderHeight,
                  filter: metalFilter,
                  background: "linear-gradient(125deg, #70797c, #edf1ee 22%, #9aa3a4 44%, #fff9e9 64%, #7b8588)",
                  transition: "width 0.4s ease, height 0.4s ease",
                }}
              />
            </div>
          </div>

          {/* Behind the pill shader so the reflections remain visible on both ends. */}
          <div data-shape-metal-contour={metalTone}
            aria-hidden
            style={{
              position: "absolute",
              inset: "1px",
              zIndex: 5,
              borderRadius: "100px",
              border: `1px solid ${metalTone === "gold" ? "#b79b53" : "#a2afb0"}`,
              boxShadow: metalTone === "gold"
                ? "inset 0 1px 0 rgba(255, 249, 209, 0.95), inset 0 -1px 0 rgba(111, 61, 0, 0.75), 0 0 0 1px rgba(101, 55, 0, 0.65)"
                : "inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 -1px 0 rgba(72, 91, 95, 0.8), 0 0 0 1px rgba(43, 57, 60, 0.7)",
              pointerEvents: "none",
            }}
          />

          <button
            ref={buttonRef}
            type="button"
            data-cta-target
            onClick={handleClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onMouseDown={() => setIsPressed(true)}
            onMouseUp={() => setIsPressed(false)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: dimensions.width,
              height: dimensions.height,
              background: "transparent",
              border: "none",
              cursor: "pointer",
              zIndex: 40,
              transformStyle: "preserve-3d",
              transform: "translateZ(25px)",
              transition:
                "all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1), width 0.4s ease, height 0.4s ease",
              overflow: "hidden",
              borderRadius: "100px",
            }}
            aria-label={label.replace(/\s+/g, " ")}
          >
            {ripples.map((ripple) => (
              <span
                key={ripple.id}
                style={{
                  position: "absolute",
                  left: `${ripple.x}px`,
                  top: `${ripple.y}px`,
                  width: "20px",
                  height: "20px",
                  borderRadius: "50%",
                  background:
                    "radial-gradient(circle, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0) 70%)",
                  pointerEvents: "none",
                  animation: "ripple-animation 0.6s ease-out",
                }}
              />
            ))}
          </button>
        </div>
      </div>
    </div>
  );
}
