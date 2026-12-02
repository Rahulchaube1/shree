import { cn } from '@/lib/utils';

const Layout = ({
  children,
  sidebarCollapsed = false,
  wide = false,
}: {
  children: React.ReactNode;
  sidebarCollapsed?: boolean;
  wide?: boolean;
}) => {
  return (
    <main
      className={cn(
        'bg-light-primary dark:bg-dark-primary min-h-screen transition-[padding] duration-200 ease-out',
        sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-[228px]',
      )}
    >
      <div
        className={
          wide ? 'mx-auto' : 'max-w-[1080px] mx-auto px-4 sm:px-6 lg:px-8'
        }
      >
        {children}
      </div>
    </main>
  );
};

export default Layout;
