const Layout = ({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) => {
  return (
    <main className="q-app-main min-h-screen bg-light-primary dark:bg-dark-primary">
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
