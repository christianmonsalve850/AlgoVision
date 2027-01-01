

export type CallFrameProps = {
    name: string;
    // args: Record<string, any>;
    args: string;
    isActive?: boolean;
};

export type ExecutionStep = {
  stepNumber: number;
  line: number;
  functionName: string; // e.g., "floodFill" or "class Solution"
  expression: string;   // e.g., "class Solution:" or "if not image:"
  variables: Record<string, any>;
};

export type ExecutionTraceProps = {
  currentStep: number;
  totalSteps: number;
  onStepChange: (step: number) => void;
  children: React.ReactNode; // Instantiates the stacks, loops, and VariableState collections
};

export type ExecutionTrace = {
  steps: ExecutionStep[];
}

export type PointerColor =
  | "purple"
  | "emerald"
  | "amber"
  | "rose"
  | "cyan";

export interface ArrayPointer {
  name: string;
  index: number;
  color?: PointerColor;
}

export interface HashMapPointer {
  name: string;
  key: string;
  color?: PointerColor;
}

export interface TreePointer {
  name: string;
  nodeId: string;
  color?: PointerColor;
}

export interface GraphPointer {
  name: string;
  nodeId: string;
  color?: PointerColor;
}

export type Pointer = ArrayPointer;
