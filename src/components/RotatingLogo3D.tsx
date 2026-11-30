import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';

/**
 * Interactive 3D rotating Vings Tech winged-V icon (/icon.png).
 * Extrudes the transparent icon shape directly along the Z-axis with no enclosing box or frame.
 */
export const RotatingLogo3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { stiffness: 140, damping: 18, mass: 0.6 };
  const tiltX = useSpring(useTransform(mouseY, [-0.5, 0.5], [14, -14]), springConfig);
  const tiltY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-16, 16]), springConfig);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  // Z-axis slices extrude only the icon silhouette itself into a solid 3D form
  const depthSlices = [-8, -6, -4, -2, 0, 2, 4, 6, 8];

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full aspect-square max-w-[480px] mx-auto flex items-center justify-center select-none cursor-grab active:cursor-grabbing"
      style={{ perspective: '1200px' }}
    >
      {/* Soft organic ambient glow behind the floating 3D icon */}
      <motion.div
        animate={{ scale: [1, 1.14, 1], opacity: [0.4, 0.7, 0.4] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-[75%] h-[75%] rounded-full bg-gradient-to-tr from-blue-500/20 via-cyan-400/18 to-indigo-500/20 blur-3xl pointer-events-none"
      />

      {/* Pointer-interactive 3D Stage */}
      <motion.div
        style={{
          rotateX: tiltX,
          rotateY: tiltY,
          transformStyle: 'preserve-3d',
        }}
        className="relative w-full h-full flex items-center justify-center"
      >
        {/* Levitating & 360° Rotating 3D Icon */}
        <motion.div
          animate={{ y: [-10, 10, -10] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative w-[86%] aspect-square flex items-center justify-center"
        >
          <motion.div
            animate={{
              rotateY: [0, 360],
              rotateX: [-8, 8, -8],
            }}
            transition={{
              rotateY: { duration: 10, repeat: Infinity, ease: 'linear' },
              rotateX: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
            }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative w-full h-full"
          >
            {/* Extruded inner depth slices */}
            {depthSlices.map((z) => (
              <img
                key={z}
                src="/icon.png"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                style={{
                  transform: `translateZ(${z}px)`,
                  filter: 'brightness(0.45) saturate(1.45)',
                }}
              />
            ))}

            {/* Back face */}
            <img
              src="/icon.png"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none drop-shadow-[0_14px_28px_rgba(6,182,212,0.35)]"
              style={{
                transform: 'rotateY(180deg) translateZ(10px)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
            />

            {/* Front face */}
            <img
              src="/icon.png"
              alt="Vings Tech 3D Icon"
              className="relative w-full h-full object-contain pointer-events-none drop-shadow-[0_14px_28px_rgba(37,99,235,0.35)]"
              style={{
                transform: 'translateZ(10px)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
            />
          </motion.div>
        </motion.div>

        {/* Ground levitation shadow */}
        <motion.div
          animate={{ scale: [1, 0.82, 1], opacity: [0.32, 0.18, 0.32] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-[4%] w-52 md:w-68 h-6 rounded-full bg-blue-600/25 dark:bg-cyan-400/25 blur-xl pointer-events-none"
        />
      </motion.div>
    </div>
  );
};
