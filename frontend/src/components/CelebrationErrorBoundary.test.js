import CelebrationErrorBoundary from './CelebrationErrorBoundary';

describe('CelebrationErrorBoundary',()=>{
  it('renders its children while the celebration is healthy',()=>{
    const boundary=new CelebrationErrorBoundary({children:'celebration'});
    expect(boundary.render()).toBe('celebration');
  });

  it('shows a recovery screen instead of an empty renderer after an error',()=>{
    const boundary=new CelebrationErrorBoundary({children:'celebration'});
    boundary.state={failed:true};
    const screen=boundary.render();
    expect(screen.props.role).toBe('alert');
    expect(screen.props.children[0].props.children).toContain('couldn’t open');
    expect(screen.props.children[2].props.children).toHaveLength(2);
  });
});
