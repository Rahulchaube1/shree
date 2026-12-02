const MessageBoxLoading = () => {
  return (
    <div className="flex flex-col space-y-4 w-full lg:w-[68%] py-2 animate-pulse">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-[74px] rounded-xl bg-light-secondary dark:bg-[#202222] border border-light-200 dark:border-dark-200"
          />
        ))}
      </div>
      <div className="space-y-2.5 pt-2">
        <div className="h-3 rounded-full w-full bg-light-secondary dark:bg-[#252727]" />
        <div className="h-3 rounded-full w-11/12 bg-light-secondary dark:bg-[#252727]" />
        <div className="h-3 rounded-full w-9/12 bg-light-secondary dark:bg-[#252727]" />
        <div className="h-3 rounded-full w-10/12 bg-light-secondary dark:bg-[#252727]" />
      </div>
    </div>
  );
};

export default MessageBoxLoading;
