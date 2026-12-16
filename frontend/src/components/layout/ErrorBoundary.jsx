import { Component } from 'react'
import { HttpErrorView } from '../ui/HttpErrorView'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught an error:', error, info)
  }

  handleReset = () => {
    this.setState({ hasError: false })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="arn-main">
          <HttpErrorView code={500} onRetry={this.handleReset} />
        </div>
      )
    }

    return this.props.children
  }
}
