/*
  ErrorBoundary — stops a failure in one part of the page from blanking the
  whole site. If anything inside it throws while rendering, or a lazy-loaded
  chunk fails to arrive, it shows `fallback` instead and the rest of the page
  carries on.
  Props:
    fallback (node)  — what to show in place of the children after a failure
    children (node)
  It has to be a class: React only supports error boundaries as class
  components. No styles of its own.
*/
import { Component } from 'react'

class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    // Message only: enough to diagnose, and nothing a visitor typed can be in it.
    console.error('A section failed to render and fell back:', error?.message)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export default ErrorBoundary
