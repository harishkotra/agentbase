import Link from "next/link";
import { Github } from "lucide-react";

export const Footer = () => {
    return (
        <footer className="border-t bg-background">
            <div className="container mx-auto flex flex-col items-center justify-between gap-4 py-10 px-4 md:h-24 md:flex-row md:py-0">
                <div className="flex flex-col items-center gap-4 px-8 md:flex-row md:gap-2 md:px-0">
                    <p className="text-center text-sm leading-loose text-muted-foreground md:text-left">
                        Built by{" "}
                        <a href="https://agentbuilder.tools" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
                            AgentBuilder Tools
                        </a>
                        .
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    <Link href="/terms" className="text-sm font-medium underline-offset-4 hover:underline">
                        Terms
                    </Link>
                    <Link href="/privacy" className="text-sm font-medium underline-offset-4 hover:underline">
                        Privacy
                    </Link>
                    <Link href="https://github.com/agentbuilder/agentbase" target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
                        <Github className="h-5 w-5" />
                    </Link>
                </div>
            </div>
        </footer>
    );
};
