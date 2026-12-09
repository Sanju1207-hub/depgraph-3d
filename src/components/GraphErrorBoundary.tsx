import { Component, type ReactNode } from 'react'
import GraphFallback from './GraphFallback'
import type { CodebaseGraphData, GraphNode } from '../engine/types'

interface GraphErrorBoundaryProps {
  children: ReactNode
  data: CodebaseGraphData
  onSelect: (node: GraphNode | null) => void
  onRetry: () => void
}

interface GraphErrorBoundaryState {
  error: Error | null
}

export default class GraphErrorBoundary extends Component<GraphErrorBoundaryProps, GraphErrorBoundaryState> {
  state: GraphErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): GraphErrorBoundaryState {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <GraphFallback
          data={this.props.data}
          message={`The 3D renderer failed while starting: ${this.state.error.message || 'unknown renderer error'}`}
          onSelect={this.props.onSelect}
          onRetry={this.props.onRetry}
        />
      )
    }
    return this.props.children
  }
}
