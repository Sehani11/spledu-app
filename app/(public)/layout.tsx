import { Footer } from '@/components/layout/Footer'
import { Navbar } from '@/components/layout/Navbar'

const PublicLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-h-screen flex-col">
    <Navbar />
    <main className="flex-1">{children}</main>
    <Footer />
  </div>
)

export default PublicLayout
