/*
  Ball — one faceted icosahedron carrying a technology logo as a surface decal,
  with a small static label underneath.
  Props: texture (image URL), label (string), position ([x, y, z]),
  color (the ball's base colour, from the site palette).

  Each ball spins on its own: dragging one rotates only that ball, never the
  scene. Pointer move/up are bound to the window so a drag keeps tracking even
  when the cursor leaves the ball. A drag also ends if the browser cancels
  the touch (the page started scrolling) or the button was let go somewhere
  the page could not see, such as outside the window.

  Renders inside the shared <Canvas> in SkillsCanvas.jsx — all balls share one
  WebGL context. The label sits outside <Float> so it stays put while the ball
  bobs.
*/
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Decal, Float, Html, useTexture } from '@react-three/drei'

const DRAG_SPEED = 0.011
const EASING = 0.12

function Ball({ texture, label, position, color }) {
  const [decal] = useTexture([texture])
  const meshRef = useRef()
  const target = useRef({ x: 0, y: 0 })
  const dragging = useRef(false)
  const last = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const onUp = () => {
      if (!dragging.current) return
      dragging.current = false
      document.body.style.cursor = ''
    }
    const onMove = (e) => {
      if (!dragging.current) return
      // No button is down any more: the release happened out of sight.
      if (e.buttons === 0) return onUp()
      target.current.y += (e.clientX - last.current.x) * DRAG_SPEED
      target.current.x += (e.clientY - last.current.y) * DRAG_SPEED
      last.current = { x: e.clientX, y: e.clientY }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      // The orbs can be swapped for the flat pills mid-hover (the window was
      // narrowed); do not leave the page with a "grab" cursor.
      document.body.style.cursor = ''
    }
  }, [])

  // Ease toward the dragged angle so releasing doesn't stop it dead.
  useFrame(() => {
    const mesh = meshRef.current
    if (!mesh) return
    mesh.rotation.y += (target.current.y - mesh.rotation.y) * EASING
    mesh.rotation.x += (target.current.x - mesh.rotation.x) * EASING
  })

  return (
    <group position={position}>
      <Float speed={1.5} rotationIntensity={0.5} floatIntensity={1.1}>
        <mesh
          ref={meshRef}
          onPointerDown={(e) => {
            e.stopPropagation()
            dragging.current = true
            last.current = { x: e.clientX, y: e.clientY }
            document.body.style.cursor = 'grabbing'
          }}
          onPointerOver={() => {
            if (!dragging.current) document.body.style.cursor = 'grab'
          }}
          onPointerOut={() => {
            if (!dragging.current) document.body.style.cursor = ''
          }}
        >
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color={color}
            roughness={0.42}
            metalness={0.05}
            polygonOffset
            polygonOffsetFactor={-5}
            flatShading
          />
          {/* Bigger than the ball's "natural" decal size, and self-lit via
              emissiveMap so a pale logo still reads on a pale ball
              instead of being dimmed by the scene lighting. */}
          <Decal position={[0, 0, 1]} rotation={[0, 0, 0]} scale={1.22}>
            <meshStandardMaterial
              map={decal}
              emissiveMap={decal}
              emissive="#ffffff"
              emissiveIntensity={0.38}
              roughness={0.5}
              metalness={0}
              transparent
              polygonOffset
              polygonOffsetFactor={-10}
              toneMapped={false}
            />
          </Decal>
        </mesh>
      </Float>

      {/* drei gives its labels a z-index in the millions by default, which
          would paint them over the nav and the chat. Keep it small. */}
      <Html center position={[0, -1.75, 0]} zIndexRange={[10, 0]}>
        <span className="ball-label" aria-hidden="true">{label}</span>
      </Html>
    </group>
  )
}

export default Ball
